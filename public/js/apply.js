requireLogin();
const token = localStorage.getItem("token");
const applyForm = document.getElementById("applyForm");
const fromDateInput = document.querySelector("input[name='fromDate']");
const toDateInput = document.querySelector("input[name='toDate']");

const today = new Date().toISOString().split("T")[0];
if (fromDateInput) fromDateInput.setAttribute("min", today);
if (toDateInput) toDateInput.setAttribute("min", today);

if (fromDateInput && toDateInput) {
  fromDateInput.addEventListener("change", () => {
    if (fromDateInput.value) {
      toDateInput.setAttribute("min", fromDateInput.value);
    } else {
      toDateInput.setAttribute("min", today);
    }
  });
}

if (applyForm) {
  applyForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = new FormData(applyForm);
    const payload = {
      leaveType: data.get("leaveType"),
      fromDate: data.get("fromDate"),
      toDate: data.get("toDate"),
      reason: data.get("reason"),
    };
    const response = await fetch("/api/leave", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const result = await response.json();
    const feedback = document.getElementById("applyMessage");
    if (result.error) {
      feedback.style.color = "#d64545";
      feedback.textContent = result.error;
      return;
    }
    feedback.classList.add("success");
    feedback.style.color = "#2f8f4f";
    feedback.textContent =
      result.message || "Leave request submitted successfully.";
    applyForm.reset();
    setTimeout(() => {
      window.location.href = "/employee.html";
    }, 1000);
  });
}
