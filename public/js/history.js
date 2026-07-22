requireLogin();
const token = localStorage.getItem("token");

async function loadHistory(fromDate = "", toDate = "") {
  let url = "/api/leaves";
  const params = new URLSearchParams();
  if (fromDate) params.set("fromDate", fromDate);
  if (toDate) params.set("toDate", toDate);
  if ([...params].length) url += `?${params.toString()}`;

  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const result = await response.json();
  const tableBody = document.querySelector("#historyTable tbody");
  const feedback = document.getElementById("historyMessage");
  tableBody.innerHTML = "";
  feedback.textContent = "";
  if (result.error) {
    feedback.textContent = result.error;
    return;
  }
  const leaves = result.leaves || [];
  if (!leaves.length) {
    tableBody.innerHTML =
      '<tr><td colspan="6">No leave history found.</td></tr>';
    return;
  }
  leaves.forEach((leave) => {
    const row = document.createElement("tr");
    row.innerHTML = `
      <td>${leave.leave_type}</td>
      <td>${leave.from_date}</td>
      <td>${leave.to_date}</td>
      <td>${leave.status}</td>
      <td>${leave.reason}</td>
    `;
    tableBody.appendChild(row);
  });
}

const historyFilterButton = document.getElementById("historyFilterButton");
const historyClearButton = document.getElementById("historyClearButton");

historyFilterButton.addEventListener("click", () => {
  const fromDate = document.getElementById("filterFrom").value;
  const toDate = document.getElementById("filterTo").value;
  loadHistory(fromDate, toDate);
});

historyClearButton.addEventListener("click", () => {
  document.getElementById("filterFrom").value = "";
  document.getElementById("filterTo").value = "";
  loadHistory();
});

loadHistory();
