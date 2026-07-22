requireLogin();
const token = localStorage.getItem("token");

async function loadProfile() {
  const response = await fetch("/api/profile", {
    headers: { Authorization: `Bearer ${token}` },
  });
  const result = await response.json();
  const message = document.getElementById("profileMessage");

  if (result.error) {
    message.textContent = result.error;
    return;
  }

  document.getElementById("name").value = result.user.name;
  document.getElementById("email").value = result.user.email;
  document.getElementById("employeeId").value = result.user.employee_id;
  document.getElementById("role").value = result.user.role;
  const backLink = document.querySelector("a[href='/employee.html']");
  if (result.user.role === "admin") {
    backLink.setAttribute("href", "/admin.html");
  }
}

async function saveProfile(event) {
  event.preventDefault();
  const name = document.getElementById("name").value.trim();
  const password = document.getElementById("password").value;
  const message = document.getElementById("profileMessage");

  message.textContent = "";

  const response = await fetch("/api/profile", {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ name, password: password || undefined }),
  });

  const result = await response.json();
  if (result.error) {
    message.textContent = result.error;
    message.style.color = "#d34141";
    return;
  }

  message.style.color = "#2f8f4f";
  message.textContent = result.message;
  document.getElementById("password").value = "";
}

document.getElementById("profileForm").addEventListener("submit", saveProfile);
loadProfile();
