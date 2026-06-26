(function () {
  const state = {
    charts: {},
    dashboardStats: null,
    predictions: [],
    machines: [],
    users: [],
    alerts: [],
  };

  const els = {
    sidebar: document.getElementById("sidebar"),
    sidebarToggleBtn: document.getElementById("sidebarToggleBtn"),
    sidebarCloseBtn: document.getElementById("sidebarCloseBtn"),
    themeToggleBtn: document.getElementById("themeToggleBtn"),
    logoutBtn: document.getElementById("logoutBtn"),
    adminName: document.getElementById("adminName"),

    totalPredictions: document.getElementById("totalPredictions"),
    totalFailures: document.getElementById("totalFailures"),
    failureRate: document.getElementById("failureRate"),
    activeMachines: document.getElementById("activeMachines"),
    recentAlerts: document.getElementById("recentAlerts"),

    predictionsTableBody: document.getElementById("predictionsTableBody"),
    machinesTableBody: document.getElementById("machinesTableBody"),
    usersTableBody: document.getElementById("usersTableBody"),

    toggleCreateUserBtn: document.getElementById("toggleCreateUserBtn"),
    createUserForm: document.getElementById("createUserForm"),
    createUserMsg: document.getElementById("createUserMsg"),
    newUsername: document.getElementById("newUsername"),
    newEmail: document.getElementById("newEmail"),
    newPassword: document.getElementById("newPassword"),
    newRole: document.getElementById("newRole"),

    refreshPredictionsBtn: document.getElementById("refreshPredictionsBtn"),
    refreshMachinesBtn: document.getElementById("refreshMachinesBtn"),
  };

  document.addEventListener("DOMContentLoaded", init);

  async function init() {
    bindUI();
    applyTheme();
    await guardAdmin();
    await loadAllAdminData();
  }

  function bindUI() {
    document.querySelectorAll(".nav-link").forEach((btn) => {
      btn.addEventListener("click", () => switchSection(btn.dataset.section, btn));
    });

    els.sidebarToggleBtn?.addEventListener("click", () => {
      els.sidebar.classList.add("open");
    });

    els.sidebarCloseBtn?.addEventListener("click", () => {
      els.sidebar.classList.remove("open");
    });

    els.themeToggleBtn?.addEventListener("click", toggleTheme);

    els.logoutBtn?.addEventListener("click", async () => {
      try {
        if (window.PMApi && window.PMApi.logout) {
          await window.PMApi.logout();
        }
      } catch (e) {
        console.warn("Logout request failed", e);
      }
      window.location.href = "/";
    });

    els.toggleCreateUserBtn?.addEventListener("click", () => {
      els.createUserForm.classList.toggle("hidden");
      els.createUserMsg.textContent = "";
      els.createUserMsg.className = "form-message";
    });

    els.createUserForm?.addEventListener("submit", handleCreateUser);

    els.refreshPredictionsBtn?.addEventListener("click", loadPredictions);
    els.refreshMachinesBtn?.addEventListener("click", loadMachines);
  }

  async function guardAdmin() {
    try {
      const profile = await window.PMApi.getProfile();
      if (!profile || profile.role !== "admin") {
        window.location.href = "/";
        return;
      }
      els.adminName.textContent = profile.username || "Admin";
    } catch (error) {
      window.location.href = "/";
    }
  }

  async function loadAllAdminData() {
    await Promise.allSettled([
      loadDashboardStats(),
      loadPredictions(),
      loadMachines(),
      loadUsers(),
      loadAlerts(),
    ]);
    renderCharts();
  }

  async function loadDashboardStats() {
    try {
      const data = await window.PMApi.getAdminDashboardStats();
      state.dashboardStats = data;

      els.totalPredictions.textContent = data.total_predictions ?? 0;
      els.totalFailures.textContent = data.total_failures ?? 0;
      els.failureRate.textContent = `${data.failure_rate ?? 0}%`;
      els.activeMachines.textContent = data.active_machines ?? 0;
    } catch (error) {
      console.error("Failed to load dashboard stats", error);
    }
  }

  async function loadPredictions() {
    try {
      const data = await window.PMApi.getPredictionHistory();
      state.predictions = Array.isArray(data) ? data : data.results || [];
      renderPredictionsTable();
    } catch (error) {
      console.error("Failed to load predictions", error);
      els.predictionsTableBody.innerHTML = `
        <tr><td colspan="7" class="table-empty">Failed to load predictions</td></tr>
      `;
    }
  }

  async function loadMachines() {
    try {
      const data = await window.PMApi.getMachineStatus();
      state.machines = Array.isArray(data) ? data : data.results || [];
      renderMachinesTable();
    } catch (error) {
      console.error("Failed to load machines", error);
      els.machinesTableBody.innerHTML = `
        <tr><td colspan="6" class="table-empty">Failed to load machines</td></tr>
      `;
    }
  }

  async function loadUsers() {
    try {
      const data = await window.PMApi.getUsers();
      state.users = Array.isArray(data) ? data : data.results || [];
      renderUsersTable();
    } catch (error) {
      console.error("Failed to load users", error);
      els.usersTableBody.innerHTML = `
        <tr><td colspan="4" class="table-empty">Failed to load users</td></tr>
      `;
    }
  }

  async function loadAlerts() {
    try {
      const data = await window.PMApi.getAlerts();
      state.alerts = Array.isArray(data) ? data.slice(0, 5) : [];
      renderAlerts();
    } catch (error) {
      console.error("Failed to load alerts", error);
      els.recentAlerts.innerHTML = `<div class="empty-state">Failed to load alerts</div>`;
    }
  }

  function renderPredictionsTable() {
    if (!state.predictions.length) {
      els.predictionsTableBody.innerHTML = `
        <tr><td colspan="7" class="table-empty">No predictions found</td></tr>
      `;
      return;
    }

    els.predictionsTableBody.innerHTML = state.predictions.map((item) => `
      <tr>
        <td>${item.id ?? "-"}</td>
        <td>${escapeHtml(item.machine_id ?? "-")}</td>
        <td>${escapeHtml(item.username ?? item.user ?? "-")}</td>
        <td>
          <span class="badge ${item.predicted_failure ? "badge--danger" : "badge--success"}">
            ${item.predicted_failure ? "Yes" : "No"}
          </span>
        </td>
        <td>${escapeHtml(item.failure_type ?? "No Failure")}</td>
        <td>${escapeHtml(item.health_status ?? "-")}</td>
        <td>${formatDate(item.created_at)}</td>
      </tr>
    `).join("");
  }

  function renderMachinesTable() {
    if (!state.machines.length) {
      els.machinesTableBody.innerHTML = `
        <tr><td colspan="6" class="table-empty">No machines found</td></tr>
      `;
      return;
    }

    els.machinesTableBody.innerHTML = state.machines.map((item) => `
      <tr>
        <td>${escapeHtml(item.machine_id ?? "-")}</td>
        <td>${escapeHtml(item.machine_name ?? item.name ?? "-")}</td>
        <td>${escapeHtml(item.machine_type ?? "-")}</td>
        <td>${escapeHtml(item.location ?? "-")}</td>
        <td><span class="badge badge--neutral">${escapeHtml(item.health_status ?? item.status ?? "-")}</span></td>
        <td>${formatDate(item.last_prediction_time || item.last_prediction_at)}</td>
      </tr>
    `).join("");
  }

  function renderUsersTable() {
    if (!state.users.length) {
      els.usersTableBody.innerHTML = `
        <tr><td colspan="4" class="table-empty">No users found</td></tr>
      `;
      return;
    }

    els.usersTableBody.innerHTML = state.users.map((user) => `
      <tr>
        <td>${escapeHtml(user.username ?? "-")}</td>
        <td>${escapeHtml(user.email ?? "-")}</td>
        <td>${escapeHtml(user.role ?? "-")}</td>
        <td>
          <span class="badge ${user.is_active === false ? "badge--danger" : "badge--success"}">
            ${user.is_active === false ? "Inactive" : "Active"}
          </span>
        </td>
      </tr>
    `).join("");
  }

  function renderAlerts() {
    if (!state.alerts.length) {
      els.recentAlerts.innerHTML = `<div class="empty-state">No alerts found</div>`;
      return;
    }

    els.recentAlerts.innerHTML = state.alerts.map((alert) => `
      <article class="list-item">
        <div class="list-item__main">
          <div class="list-item__title">${escapeHtml(alert.machine_id ?? "-")} - ${escapeHtml(alert.failure_type ?? "Failure")}</div>
          <div class="list-item__meta">${formatDate(alert.created_at)}</div>
        </div>
        <div>
          <span class="badge badge--danger">${escapeHtml(alert.health_status ?? "alert")}</span>
        </div>
      </article>
    `).join("");
  }

  async function handleCreateUser(event) {
    event.preventDefault();

    const payload = {
      username: els.newUsername.value.trim(),
      email: els.newEmail.value.trim(),
      password: els.newPassword.value,
      role: els.newRole.value,
    };

    if (!payload.username || !payload.email || !payload.password) {
      showFormMessage("All fields are required.", "error");
      return;
    }

    try {
      await window.PMApi.createUser(payload);
      showFormMessage("User created successfully.", "success");
      els.createUserForm.reset();
      await loadUsers();
    } catch (error) {
      const msg =
        error?.message ||
        error?.detail ||
        "Failed to create user.";
      showFormMessage(msg, "error");
    }
  }

  function showFormMessage(message, type) {
    els.createUserMsg.textContent = message;
    els.createUserMsg.className = `form-message ${type === "success" ? "form-message--success" : "form-message--error"}`;
  }

  function switchSection(sectionName, clickedBtn) {
    document.querySelectorAll(".panel-section").forEach((section) => {
      section.classList.remove("active");
    });

    document.querySelectorAll(".nav-link").forEach((btn) => {
      btn.classList.remove("active");
    });

    document.getElementById(`section-${sectionName}`)?.classList.add("active");
    clickedBtn.classList.add("active");

    if (window.innerWidth < 992) {
      els.sidebar.classList.remove("open");
    }

    if (sectionName === "charts") {
      setTimeout(renderCharts, 50);
    }
  }

  function renderCharts() {
    const stats = state.dashboardStats || {};
    const predictions = state.predictions || [];
    const machines = state.machines || [];

    destroyChart("failureTypeChart");
    destroyChart("machineHealthChart");
    destroyChart("predictionTrendChart");

    const failureTypeCounts = {};
    predictions.forEach((p) => {
      const key = p.failure_type || "No Failure";
      failureTypeCounts[key] = (failureTypeCounts[key] || 0) + 1;
    });

    const machineHealthCounts = {};
    machines.forEach((m) => {
      const key = m.health_status || m.status || "Unknown";
      machineHealthCounts[key] = (machineHealthCounts[key] || 0) + 1;
    });

    const trendMap = {};
    predictions.forEach((p) => {
      const date = formatDateOnly(p.created_at);
      if (!date) return;
      trendMap[date] = (trendMap[date] || 0) + 1;
    });

    const trendLabels = Object.keys(trendMap).sort();
    const trendValues = trendLabels.map((k) => trendMap[k]);

    state.charts.failureTypeChart = new Chart(document.getElementById("failureTypeChart"), {
      type: "doughnut",
      data: {
        labels: Object.keys(failureTypeCounts),
        datasets: [{
          data: Object.values(failureTypeCounts),
          backgroundColor: ["#01696f", "#da7101", "#a13544", "#437a22", "#006494", "#7a39bb"],
          borderWidth: 0
        }]
      },
      options: chartBaseOptions()
    });

    state.charts.machineHealthChart = new Chart(document.getElementById("machineHealthChart"), {
      type: "bar",
      data: {
        labels: Object.keys(machineHealthCounts),
        datasets: [{
          label: "Machines",
          data: Object.values(machineHealthCounts),
          backgroundColor: "#01696f",
          borderRadius: 8
        }]
      },
      options: {
        ...chartBaseOptions(),
        scales: {
          y: { beginAtZero: true }
        }
      }
    });

    state.charts.predictionTrendChart = new Chart(document.getElementById("predictionTrendChart"), {
      type: "line",
      data: {
        labels: trendLabels,
        datasets: [{
          label: "Predictions",
          data: trendValues,
          borderColor: "#01696f",
          backgroundColor: "rgba(1, 105, 111, 0.12)",
          fill: true,
          tension: 0.35
        }]
      },
      options: {
        ...chartBaseOptions(),
        scales: {
          y: { beginAtZero: true }
        }
      }
    });
  }

  function chartBaseOptions() {
    return {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: "bottom"
        }
      }
    };
  }

  function destroyChart(key) {
    if (state.charts[key]) {
      state.charts[key].destroy();
      state.charts[key] = null;
    }
  }

  function toggleTheme() {
    const html = document.documentElement;
    const nextTheme = html.getAttribute("data-theme") === "dark" ? "light" : "dark";
    html.setAttribute("data-theme", nextTheme);
  }

  function applyTheme() {
    document.documentElement.setAttribute("data-theme", "light");
  }

  function formatDate(value) {
    if (!value) return "-";
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return "-";
    return d.toLocaleString();
  }

  function formatDateOnly(value) {
    if (!value) return "";
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return "";
    return d.toISOString().slice(0, 10);
  }

  function escapeHtml(value) {
    return String(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }
})();