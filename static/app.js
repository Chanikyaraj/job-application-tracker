const state = {
  token: localStorage.getItem("jwt_token"),
  user: null,
  authMode: "login",
  editingId: null,
  applications: [],
};

const els = {
  authSection: document.getElementById("auth-section"),
  dashboardSection: document.getElementById("dashboard-section"),
  userControls: document.getElementById("user-controls"),
  userName: document.getElementById("user-name"),
  tabLogin: document.getElementById("tab-login"),
  tabRegister: document.getElementById("tab-register"),
  nameField: document.getElementById("name-field"),
  authForm: document.getElementById("auth-form"),
  authSubmit: document.getElementById("auth-submit"),
  authError: document.getElementById("auth-error"),
  appForm: document.getElementById("app-form"),
  formTitle: document.getElementById("form-title"),
  cancelEditBtn: document.getElementById("cancel-edit-btn"),
  appsList: document.getElementById("applications-list"),
  searchInput: document.getElementById("search-input"),
  statusFilter: document.getElementById("status-filter"),
  logoutBtn: document.getElementById("logout-btn"),
};

function escapeHtml(value = "") {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

async function apiRequest(path, options = {}) {
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  if (state.token) {
    headers.Authorization = `Bearer ${state.token}`;
  }
  const response = await fetch(path, { ...options, headers });
  if (response.status === 401) {
    logout();
    throw new Error("Session expired. Please log in again.");
  }
  if (response.status === 204) return null;
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.detail || "Request failed");
  }
  return data;
}

function setAuthMode(mode) {
  state.authMode = mode;
  const isRegister = mode === "register";
  els.tabLogin.classList.toggle("active", !isRegister);
  els.tabRegister.classList.toggle("active", isRegister);
  els.nameField.classList.toggle("hidden", !isRegister);
  document.getElementById("full-name").required = isRegister;
  els.authSubmit.textContent = isRegister ? "Create Account" : "Login";
  els.authError.classList.add("hidden");
}

function showDashboard() {
  els.authSection.classList.add("hidden");
  els.dashboardSection.classList.remove("hidden");
  els.userControls.classList.remove("hidden");
  els.userName.textContent = state.user.full_name;
  refreshDashboard();
}

function logout() {
  state.token = null;
  state.user = null;
  localStorage.removeItem("jwt_token");
  els.dashboardSection.classList.add("hidden");
  els.userControls.classList.add("hidden");
  els.authSection.classList.remove("hidden");
}

async function refreshDashboard() {
  const params = new URLSearchParams();
  if (els.statusFilter.value !== "All") params.set("status", els.statusFilter.value);
  if (els.searchInput.value.trim()) params.set("search", els.searchInput.value.trim());

  const [apps, stats] = await Promise.all([
    apiRequest(`/api/applications?${params.toString()}`),
    apiRequest("/api/applications/stats"),
  ]);

  state.applications = apps;
  document.getElementById("stat-total").textContent = stats.total;
  document.getElementById("stat-applied").textContent = stats.Applied;
  document.getElementById("stat-interviewing").textContent = stats.Interviewing;
  document.getElementById("stat-offer").textContent = stats.Offer;
  document.getElementById("stat-rejected").textContent = stats.Rejected;
  renderApplications();
}

function renderApplications() {
  if (!state.applications.length) {
    els.appsList.innerHTML = `<div class="card">No applications found. Add your first one above.</div>`;
    return;
  }

  els.appsList.innerHTML = state.applications
    .map((app) => {
      const link = app.job_url
        ? `<a href="${escapeHtml(app.job_url)}" target="_blank" rel="noopener">View Posting</a>`
        : "";
      const salary = app.salary_range ? ` · ${escapeHtml(app.salary_range)}` : "";
      const notes = app.notes ? `<p class="app-notes">${escapeHtml(app.notes)}</p>` : "";
      return `
        <article class="app-card">
          <div>
            <h3>${escapeHtml(app.role_title)} — ${escapeHtml(app.company.name)}</h3>
            <p class="app-meta">
              ${escapeHtml(app.company.location)} · Applied ${escapeHtml(app.applied_date)}${salary} ${link}
            </p>
            ${notes}
          </div>
          <div class="app-actions">
            <span class="badge badge-${escapeHtml(app.status)}">${escapeHtml(app.status)}</span>
            <button class="btn btn-secondary" onclick="startEdit(${app.id})">Edit</button>
            <button class="btn btn-danger" onclick="deleteApplication(${app.id})">Delete</button>
          </div>
        </article>
      `;
    })
    .join("");
}

window.startEdit = function (id) {
  const app = state.applications.find((item) => item.id === id);
  if (!app) return;
  state.editingId = id;
  els.formTitle.textContent = "Edit Application";
  els.cancelEditBtn.classList.remove("hidden");
  document.getElementById("company-name").value = app.company.name;
  document.getElementById("role-title").value = app.role_title;
  document.getElementById("location").value = app.company.location;
  document.getElementById("status").value = app.status;
  document.getElementById("salary-range").value = app.salary_range || "";
  document.getElementById("applied-date").value = app.applied_date;
  document.getElementById("job-url").value = app.job_url || "";
  document.getElementById("notes").value = app.notes || "";
  window.scrollTo({ top: 0, behavior: "smooth" });
};

function resetAppForm() {
  state.editingId = null;
  els.appForm.reset();
  document.getElementById("location").value = "Remote";
  els.formTitle.textContent = "Add Application";
  els.cancelEditBtn.classList.add("hidden");
}

window.deleteApplication = async function (id) {
  if (!confirm("Delete this application?")) return;
  await apiRequest(`/api/applications/${id}`, { method: "DELETE" });
  await refreshDashboard();
};

els.tabLogin.addEventListener("click", () => setAuthMode("login"));
els.tabRegister.addEventListener("click", () => setAuthMode("register"));
els.logoutBtn.addEventListener("click", logout);
els.cancelEditBtn.addEventListener("click", resetAppForm);

els.authForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  els.authError.classList.add("hidden");
  const email = document.getElementById("email").value;
  const password = document.getElementById("password").value;
  const payload =
    state.authMode === "register"
      ? { full_name: document.getElementById("full-name").value, email, password }
      : { email, password };

  try {
    const endpoint = state.authMode === "register" ? "/api/auth/register" : "/api/auth/login";
    const data = await apiRequest(endpoint, { method: "POST", body: JSON.stringify(payload) });
    state.token = data.access_token;
    state.user = data.user;
    localStorage.setItem("jwt_token", state.token);
    els.authForm.reset();
    showDashboard();
  } catch (err) {
    els.authError.textContent = err.message;
    els.authError.classList.remove("hidden");
  }
});

els.appForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const payload = {
    company_name: document.getElementById("company-name").value,
    role_title: document.getElementById("role-title").value,
    location: document.getElementById("location").value,
    status: document.getElementById("status").value,
    salary_range: document.getElementById("salary-range").value || null,
    applied_date: document.getElementById("applied-date").value || null,
    job_url: document.getElementById("job-url").value || null,
    notes: document.getElementById("notes").value || null,
  };

  if (state.editingId) {
    await apiRequest(`/api/applications/${state.editingId}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  } else {
    await apiRequest("/api/applications", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }
  resetAppForm();
  await refreshDashboard();
});

let searchTimer;
els.searchInput.addEventListener("input", () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(refreshDashboard, 250);
});
els.statusFilter.addEventListener("change", refreshDashboard);

(async function init() {
  if (!state.token) return;
  try {
    state.user = await apiRequest("/api/auth/me");
    showDashboard();
  } catch {
    logout();
  }
})();