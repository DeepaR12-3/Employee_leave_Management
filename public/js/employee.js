requireLogin();
const token = localStorage.getItem("token");
const user = getUser();
if (user && user.role === "admin") {
  window.location.href = "/admin.html";
}

async function loadDashboard() {
  const response = await fetch("/api/leaves", {
    headers: { Authorization: `Bearer ${token}` },
  });
  const result = await response.json();
  const leaves = result.leaves || [];
  const pending = leaves.filter((leave) => leave.status === "Pending").length;
  const approved = leaves.filter((leave) => leave.status === "Approved").length;
  const rejected = leaves.filter((leave) => leave.status === "Rejected").length;
  document.getElementById("pendingCount").textContent = pending;
  document.getElementById("approvedCount").textContent = approved;
  document.getElementById("rejectedCount").textContent = rejected;
}

loadDashboard();
