requireLogin();
const token = localStorage.getItem("token");
const user = getUser();
if (user && user.role !== "admin") {
  window.location.href = "/employee.html";
}

async function loadSummary() {
  const response = await fetch("/api/summary", {
    headers: { Authorization: `Bearer ${token}` },
  });
  const result = await response.json();
  if (result.error) {
    document.getElementById("adminMessage").textContent = result.error;
    return;
  }
  document.getElementById("adminPending").textContent = result.pending;
  document.getElementById("adminApproved").textContent = result.approved;
  document.getElementById("adminRejected").textContent = result.rejected;
  document.getElementById("adminEmployees").textContent = result.employeeCount;
}

async function fetchRequests(
  fromDate = "",
  toDate = "",
  status = "All",
  leaveType = "All",
  employeeSearch = "",
) {
  let url = "/api/leaves/all";
  const params = new URLSearchParams();
  if (fromDate) params.set("fromDate", fromDate);
  if (toDate) params.set("toDate", toDate);
  if (status) params.set("status", status);
  if (leaveType) params.set("leaveType", leaveType);
  if (employeeSearch) params.set("employeeSearch", employeeSearch);
  if ([...params].length) url += `?${params.toString()}`;

  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const result = await response.json();
  const tableBody = document.querySelector("#requestTable tbody");
  const feedback = document.getElementById("adminMessage");
  tableBody.innerHTML = "";
  feedback.textContent = "";
  if (result.error) {
    feedback.textContent = result.error;
    return;
  }
  const leaves = result.leaves || [];
  if (!leaves.length) {
    tableBody.innerHTML =
      '<tr><td colspan="6">No leave requests found.</td></tr>';
    return;
  }
  leaves.forEach((leave) => {
    const row = document.createElement("tr");
    const employee = leave.users
      ? `${leave.users.name} (${leave.users.employee_id})`
      : "Unknown";
    row.innerHTML = `
      <td>${employee}</td>
      <td>${leave.leave_type}</td>
      <td>${leave.from_date}</td>
      <td>${leave.to_date}</td>
      <td>${leave.status}</td>
      <td class="table-actions">
        <button data-id="${leave.id}" data-action="approve">Approve</button>
        <button data-id="${leave.id}" data-action="reject">Reject</button>
        <button data-id="${leave.id}" data-action="delete" class="secondary">Delete</button>
      </td>
    `;
    tableBody.appendChild(row);
  });
}

async function updateStatus(leaveId, status, comment = undefined) {
  const body = { status };
  if (typeof comment !== "undefined") {
    body.comment = comment;
  }

  const response = await fetch(`/api/leaves/${leaveId}/status`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });
  const result = await response.json();
  const feedback = document.getElementById("adminMessage");
  if (result.error) {
    feedback.textContent = result.error;
    return;
  }
  feedback.style.color = "#2f8f4f";
  feedback.textContent = result.message;
  loadSummary();
  fetchRequests(
    document.getElementById("filterFrom").value,
    document.getElementById("filterTo").value,
    document.getElementById("statusFilter").value,
    document.getElementById("typeFilter").value,
    document.getElementById("employeeSearch").value,
  );
}

async function deleteLeave(leaveId) {
  const response = await fetch(`/api/leaves/${leaveId}`, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  const result = await response.json();
  const feedback = document.getElementById("adminMessage");
  if (result.error) {
    feedback.textContent = result.error;
    return;
  }
  feedback.style.color = "#2f8f4f";
  feedback.textContent = result.message;
  loadSummary();
  fetchRequests(
    document.getElementById("filterFrom").value,
    document.getElementById("filterTo").value,
    document.getElementById("statusFilter").value,
    document.getElementById("typeFilter").value,
    document.getElementById("employeeSearch").value,
  );
}

document
  .querySelector("#requestTable tbody")
  .addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    const leaveId = button.dataset.id;
    const action = button.dataset.action;
    if (action === "approve" || action === "reject") {
      updateStatus(leaveId, action === "approve" ? "Approved" : "Rejected");
    } else if (action === "delete") {
      deleteLeave(leaveId);
    }
  });

const adminFilterButton = document.getElementById("adminFilterButton");
const adminClearButton = document.getElementById("adminClearButton");

adminFilterButton.addEventListener("click", () => {
  fetchRequests(
    document.getElementById("filterFrom").value,
    document.getElementById("filterTo").value,
    document.getElementById("statusFilter").value,
    document.getElementById("typeFilter").value,
    document.getElementById("employeeSearch").value,
  );
});

adminClearButton.addEventListener("click", () => {
  document.getElementById("filterFrom").value = "";
  document.getElementById("filterTo").value = "";
  document.getElementById("statusFilter").value = "All";
  document.getElementById("typeFilter").value = "All";
  document.getElementById("employeeSearch").value = "";
  fetchRequests();
});

loadSummary();
fetchRequests();
