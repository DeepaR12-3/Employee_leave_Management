require("dotenv").config();
const express = require("express");
const path = require("path");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { createClient } = require("@supabase/supabase-js");

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_KEY;
const JWT_SECRET = process.env.JWT_SECRET || "super-secret-token";
const ADMIN_CODE = process.env.ADMIN_CODE || "admin-secret";
const LEAVE_LIMIT = Number(process.env.LEAVE_LIMIT || 12);
const SICK_LIMIT = Number(process.env.SICK_LIMIT || 10);
const CASUAL_LIMIT = Number(process.env.CASUAL_LIMIT || 10);
const PAID_LIMIT = Number(process.env.PAID_LIMIT || 10);

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error("Missing SUPABASE_URL or SUPABASE_SERVICE_KEY in .env");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: false },
});

function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.replace("Bearer ", "");
  if (!token) {
    return res.status(401).json({ error: "Authentication required" });
  }

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.user = payload;
    next();
  } catch (error) {
    return res.status(401).json({ error: "Invalid token" });
  }
}

function parseDateLocal(dateString) {
  const [year, month, day] = dateString.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function roleCheck(requiredRole) {
  return (req, res, next) => {
    if (!req.user || req.user.role !== requiredRole) {
      return res.status(403).json({ error: "Forbidden" });
    }
    next();
  };
}

app.post("/api/register", async (req, res) => {
  const { name, email, employeeId, password, role, adminCode } = req.body;
  if (!name || !email || !employeeId || !password) {
    return res.status(400).json({
      error: "Please provide name, email, employee ID, and password.",
    });
  }

  const targetRole = role === "admin" ? "admin" : "employee";
  if (targetRole === "admin" && adminCode !== ADMIN_CODE) {
    return res
      .status(403)
      .json({ error: "Valid admin code required to register as admin." });
  }

  const { data: existingEmail } = await supabase
    .from("users")
    .select("id")
    .or(`email.eq.${email},employee_id.eq.${employeeId}`)
    .limit(1)
    .single();

  if (existingEmail) {
    return res
      .status(400)
      .json({ error: "Email or employee ID already exists." });
  }

  const hashedPassword = await bcrypt.hash(password, 10);
  const { error } = await supabase.from("users").insert([
    {
      name,
      email,
      employee_id: employeeId,
      password_hash: hashedPassword,
      role: targetRole,
    },
  ]);

  if (error) {
    return res.status(500).json({ error: "Could not create account." });
  }

  return res.json({ message: "Registration successful. Please log in." });
});

app.post("/api/login", async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: "Email and password are required." });
  }

  const { data: user, error } = await supabase
    .from("users")
    .select("id, name, email, employee_id, password_hash, role")
    .eq("email", email)
    .limit(1)
    .single();

  if (error || !user) {
    return res.status(401).json({ error: "Invalid login credentials." });
  }

  const passwordMatches = await bcrypt.compare(password, user.password_hash);
  if (!passwordMatches) {
    return res.status(401).json({ error: "Invalid login credentials." });
  }

  const token = jwt.sign(
    {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
    JWT_SECRET,
    { expiresIn: "8h" },
  );

  return res.json({
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      employeeId: user.employee_id,
      role: user.role,
    },
  });
});

app.get("/api/me", authMiddleware, async (req, res) => {
  return res.json({ user: req.user });
});

app.get("/api/profile", authMiddleware, async (req, res) => {
  const { data: user, error } = await supabase
    .from("users")
    .select("id, name, email, employee_id, role")
    .eq("id", req.user.id)
    .single();

  if (error || !user) {
    return res.status(500).json({ error: "Could not load profile." });
  }

  return res.json({ user });
});

app.put("/api/profile", authMiddleware, async (req, res) => {
  const { name, password } = req.body;
  if (!name && !password) {
    return res.status(400).json({ error: "Provide a name or new password." });
  }

  const update = {};
  if (name) update.name = name;
  if (password) update.password_hash = await bcrypt.hash(password, 10);

  const { error } = await supabase
    .from("users")
    .update(update)
    .eq("id", req.user.id);

  if (error) {
    return res.status(500).json({ error: "Could not update profile." });
  }

  return res.json({ message: "Profile updated successfully." });
});

app.post("/api/leave", authMiddleware, async (req, res) => {
  const { leaveType, fromDate, toDate, reason } = req.body;
  if (!leaveType || !fromDate || !toDate || !reason) {
    return res.status(400).json({ error: "All fields are required." });
  }

  const startDate = parseDateLocal(fromDate);
  const endDate = parseDateLocal(toDate);
  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
    return res.status(400).json({ error: "Please provide valid dates." });
  }
  if (endDate < startDate) {
    return res
      .status(400)
      .json({ error: "To date must be on or after From date." });
  }

  const requestedDays = Math.floor((endDate - startDate) / 86400000) + 1;
  const currentYear = startDate.getFullYear();
  const yearStart = `${currentYear}-01-01`;
  const yearEnd = `${currentYear}-12-31`;

  const { data: existingLeaves, error: fetchError } = await supabase
    .from("leaves")
    .select("from_date, to_date, status")
    .eq("user_id", req.user.id)
    .in("status", ["Pending", "Approved"]);

  if (fetchError) {
    return res.status(500).json({ error: "Could not verify leave limit." });
  }

  const usedDays = existingLeaves.reduce((sum, leave) => {
    const start = parseDateLocal(leave.from_date);
    const end = parseDateLocal(leave.to_date);
    const effectiveStart =
      start < parseDateLocal(yearStart) ? parseDateLocal(yearStart) : start;
    const effectiveEnd =
      end > parseDateLocal(yearEnd) ? parseDateLocal(yearEnd) : end;
    if (effectiveEnd < effectiveStart) return sum;
    return sum + Math.floor((effectiveEnd - effectiveStart) / 86400000) + 1;
  }, 0);

  if (usedDays + requestedDays > LEAVE_LIMIT) {
    return res.status(400).json({
      error: `Leave limit exceeded. You have used ${usedDays} of ${LEAVE_LIMIT} days, and this request is ${requestedDays} days.`,
    });
  }

  const { error } = await supabase.from("leaves").insert([
    {
      user_id: req.user.id,
      leave_type: leaveType,
      from_date: fromDate,
      to_date: toDate,
      reason,
    },
  ]);

  if (error) {
    return res.status(500).json({ error: "Could not submit leave request." });
  }

  return res.json({ message: "Leave request submitted successfully." });
});

app.get("/api/leaves", authMiddleware, async (req, res) => {
  const { fromDate, toDate } = req.query;
  let query = supabase
    .from("leaves")
    .select(
      "id, leave_type, from_date, to_date, reason, status, created_at, updated_at",
    )
    .eq("user_id", req.user.id);

  if (fromDate && toDate) {
    query = query.lte("from_date", toDate).gte("to_date", fromDate);
  } else if (fromDate) {
    query = query.gte("to_date", fromDate);
  } else if (toDate) {
    query = query.lte("from_date", toDate);
  }

  const { data, error } = await query.order("created_at", { ascending: false });

  if (error) {
    return res.status(500).json({ error: "Could not load leave history." });
  }

  return res.json({ leaves: data });
});

app.get("/api/leave-limit", authMiddleware, async (req, res) => {
  const now = new Date();
  const yearStart = `${now.getFullYear()}-01-01`;
  const yearEnd = `${now.getFullYear()}-12-31`;

  const { data: leaves, error } = await supabase
    .from("leaves")
    .select("from_date, to_date, status")
    .eq("user_id", req.user.id)
    .in("status", ["Pending", "Approved"]);

  if (error) {
    return res.status(500).json({ error: "Could not load leave count." });
  }

  const usedDays = leaves.reduce((sum, leave) => {
    const start = new Date(leave.from_date);
    const end = new Date(leave.to_date);
    if (
      start.getFullYear() !== now.getFullYear() &&
      end.getFullYear() !== now.getFullYear()
    ) {
      return sum;
    }
    const effectiveStart =
      start < new Date(yearStart) ? new Date(yearStart) : start;
    const effectiveEnd = end > new Date(yearEnd) ? new Date(yearEnd) : end;
    const days = Math.max(
      0,
      Math.floor((effectiveEnd - effectiveStart) / 86400000) + 1,
    );
    return sum + days;
  }, 0);

  return res.json({
    limit: LEAVE_LIMIT,
    usedDays,
    remainingDays: Math.max(LEAVE_LIMIT - usedDays, 0),
  });
});

app.get(
  "/api/leaves/all",
  authMiddleware,
  roleCheck("admin"),
  async (req, res) => {
    const { fromDate, toDate, status, leaveType, employeeSearch } = req.query;
    let query = supabase
      .from("leaves")
      .select(
        "id, user_id, leave_type, from_date, to_date, reason, status, created_at, updated_at, users(name, employee_id, email)",
      );

    if (fromDate && toDate) {
      query = query.lte("from_date", toDate).gte("to_date", fromDate);
    } else if (fromDate) {
      query = query.gte("to_date", fromDate);
    } else if (toDate) {
      query = query.lte("from_date", toDate);
    }
    if (status && status !== "All") {
      query = query.eq("status", status);
    }
    if (leaveType && leaveType !== "All") {
      query = query.eq("leave_type", leaveType);
    }
    const { data, error } = await query.order("created_at", {
      ascending: false,
    });

    if (error) {
      return res
        .status(500)
        .json({ error: error.message || "Could not load all requests." });
    }

    let leaves = data || [];
    if (employeeSearch) {
      const searchTerm = employeeSearch.toLowerCase();
      leaves = leaves.filter((leave) => {
        const user = leave.users || {};
        return (
          (user.name || "").toLowerCase().includes(searchTerm) ||
          (user.employee_id || "").toLowerCase().includes(searchTerm)
        );
      });
    }

    return res.json({ leaves });
  },
);

app.get(
  "/api/summary",
  authMiddleware,
  roleCheck("admin"),
  async (req, res) => {
    const { data: leaves, error } = await supabase
      .from("leaves")
      .select("status");

    if (error) {
      return res.status(500).json({ error: "Could not load summary." });
    }

    const totals = leaves.reduce(
      (acc, leave) => {
        if (leave.status === "Pending") acc.pending += 1;
        if (leave.status === "Approved") acc.approved += 1;
        if (leave.status === "Rejected") acc.rejected += 1;
        acc.total += 1;
        return acc;
      },
      { pending: 0, approved: 0, rejected: 0, total: 0 },
    );

    const { count: totalEmployeesCount, error: usersCountError } =
      await supabase.from("users").select("id", { head: true, count: "exact" });

    if (usersCountError) {
      return res.status(500).json({ error: "Could not load employee count." });
    }

    const { data: leaveUsers, error: leaveUsersError } = await supabase
      .from("leaves")
      .select("user_id")
      .in("status", ["Pending", "Approved"]);

    if (leaveUsersError) {
      return res.status(500).json({ error: "Could not load leave status." });
    }

    const uniqueLeaveUsers = new Set(
      (leaveUsers || []).map((leave) => leave.user_id),
    );
    const activeEmployees = Math.max(
      (totalEmployeesCount || 0) - uniqueLeaveUsers.size,
      0,
    );

    return res.json({
      ...totals,
      employeeCount: activeEmployees,
      totalEmployees: totalEmployeesCount || 0,
      employeesOnLeave: uniqueLeaveUsers.size,
    });
  },
);

app.post(
  "/api/leaves/:id/status",
  authMiddleware,
  roleCheck("admin"),
  async (req, res) => {
    const leaveId = Number(req.params.id);
    const { status, comment } = req.body;
    if (!["Approved", "Rejected"].includes(status)) {
      return res
        .status(400)
        .json({ error: "Status must be Approved or Rejected." });
    }

    const { data: leaveData, error: fetchError } = await supabase
      .from("leaves")
      .select("id, user_id, leave_type, from_date, to_date, users(email, name)")
      .eq("id", leaveId)
      .single();

    if (fetchError || !leaveData) {
      return res.status(404).json({ error: "Leave request not found." });
    }

    const updatePayload = {
      status,
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabase
      .from("leaves")
      .update(updatePayload)
      .eq("id", leaveId);

    if (error) {
      return res.status(500).json({ error: "Could not update leave status." });
    }

    return res.json({ message: "Leave status updated." });
  },
);

app.delete(
  "/api/leaves/:id",
  authMiddleware,
  roleCheck("admin"),
  async (req, res) => {
    const leaveId = Number(req.params.id);
    const { error } = await supabase.from("leaves").delete().eq("id", leaveId);
    if (error) {
      return res.status(500).json({ error: "Could not delete leave record." });
    }
    return res.json({ message: "Leave deleted." });
  },
);

app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
