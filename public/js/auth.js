function getToken() {
  return localStorage.getItem("token");
}

function getUser() {
  const raw = localStorage.getItem("user");
  return raw ? JSON.parse(raw) : null;
}

function saveSession(token, user) {
  localStorage.setItem("token", token);
  localStorage.setItem("user", JSON.stringify(user));
}

function logout() {
  localStorage.removeItem("token");
  localStorage.removeItem("user");
  window.location.href = "/index.html";
}

function requireLogin() {
  const token = getToken();
  if (!token) {
    window.location.href = "/index.html";
  }
}

function redirectIfAuthenticated() {
  const user = getUser();
  if (!user) {
    return;
  }
  if (user.role === "admin") {
    window.location.href = "/admin.html";
    return;
  }
  window.location.href = "/employee.html";
}

async function postJson(url, body) {
  return fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }).then((res) => res.json());
}

const loginForm = document.getElementById("loginForm");
const registerForm = document.getElementById("registerForm");
const logoutButton = document.getElementById("logoutButton");

if (loginForm) {
  redirectIfAuthenticated();
  const successMessage = new URLSearchParams(window.location.search).get(
    "registered",
  );
  const loginFeedback = document.getElementById("loginError");
  if (successMessage) {
    loginFeedback.classList.add("success");
    loginFeedback.textContent =
      "Registration complete. Please login to continue.";
  }

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const submitBtn = loginForm.querySelector('button[type="submit"]');
    const originalText = submitBtn.innerHTML;
    submitBtn.innerHTML =
      '<i class="fas fa-spinner fa-spin"></i> Logging in...';
    submitBtn.disabled = true;

    const formData = new FormData(loginForm);
    const email = formData.get("email");
    const password = formData.get("password");
    const result = await postJson("/api/login", { email, password });

    const feedback = document.getElementById("loginError");
    if (result.error) {
      feedback.classList.remove("success");
      feedback.textContent = result.error;
      submitBtn.innerHTML = originalText;
      submitBtn.disabled = false;
      return;
    }

    saveSession(result.token, result.user);
    if (result.user.role === "admin") {
      window.location.href = "/admin.html";
      return;
    }
    window.location.href = "/employee.html";
  });
}

if (registerForm) {
  registerForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const submitBtn = registerForm.querySelector('button[type="submit"]');
    const originalText = submitBtn.innerHTML;
    submitBtn.innerHTML =
      '<i class="fas fa-spinner fa-spin"></i> Registering...';
    submitBtn.disabled = true;

    const data = new FormData(registerForm);
    const payload = {
      name: data.get("name"),
      email: data.get("email"),
      employeeId: data.get("employeeId"),
      password: data.get("password"),
      role: data.get("role"),
      adminCode: data.get("adminCode"),
    };
    const result = await postJson("/api/register", payload);
    const feedback = document.getElementById("registerError");
    if (result.error) {
      feedback.classList.remove("success");
      feedback.textContent = result.error;
      submitBtn.innerHTML = originalText;
      submitBtn.disabled = false;
      return;
    }
    window.location.href = "/login.html?registered=1";
  });
}

if (logoutButton) {
  logoutButton.addEventListener("click", logout);
}
