/* =============================================================
   operator.js — Operator Dashboard JS
   All API calls go through api.js (window.API_BASE = 'http://127.0.0.1:8000/api')
   ============================================================= */

'use strict';

// ── Auth guard ────────────────────────────────────────────────────────────────
(async function init() {
  // Pick up token passed via URL hash from login redirect
  const hash = window.location.hash;
  if (hash.startsWith('#t=')) {
    const [acc, ref] = hash.slice(3).split('|');
    window.pmAuth = { accessToken: decodeURIComponent(acc), refreshToken: decodeURIComponent(ref || '') };
    history.replaceState(null, '', window.location.pathname);
  }

  if (!window.pmAuth?.accessToken) {
    window.location.href = '/';
    return;
  }

  try {
    const profile = await apiGet('/auth/profile/');
    window.pmAuth.user = profile;
    document.getElementById('user-name').textContent  = profile.first_name || profile.username;
    document.getElementById('user-avatar').textContent = (profile.first_name?.[0] || profile.username[0]).toUpperCase();
    if (profile.role === 'admin') {
      document.getElementById('admin-link').style.display = 'flex';
    }
  } catch (e) {
    window.location.href = '/';
    return;
  }

  loadKPIs();
  loadAlertBadge();
  initTheme();
  initSidebar();
  initNav();
  initLogout();
  initPredictForm();
})();

// ── Theme ─────────────────────────────────────────────────────────────────────
function initTheme() {
  const html = document.documentElement;
  const stored = html.getAttribute('data-theme') || (matchMedia('(prefers-color-scheme:dark)').matches ? 'dark' : 'light');
  html.setAttribute('data-theme', stored);
  const btn = document.querySelector('[data-theme-toggle]');
  if (btn) btn.addEventListener('click', () => {
    const next = html.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    html.setAttribute('data-theme', next);
    updateThemeIcon(btn, next);
  });
  if (btn) updateThemeIcon(btn, stored);
}
function updateThemeIcon(btn, theme) {
  btn.innerHTML = theme === 'dark'
    ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>'
    : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
}

// ── Sidebar ───────────────────────────────────────────────────────────────────
function initSidebar() {
  const sidebar = document.getElementById('sidebar');
  document.getElementById('sidebar-toggle').addEventListener('click', () => {
    sidebar.classList.add('open');
    document.body.classList.add('sidebar-overlay-active');
  });
  document.getElementById('sidebar-close').addEventListener('click', closeSidebar);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSidebar(); });
  document.body.addEventListener('click', e => {
    if (document.body.classList.contains('sidebar-overlay-active') &&
        !sidebar.contains(e.target) &&
        e.target.id !== 'sidebar-toggle') closeSidebar();
  });
}
function closeSidebar() {
  document.getElementById('sidebar').classList.remove('open');
  document.body.classList.remove('sidebar-overlay-active');
}

// ── Navigation ────────────────────────────────────────────────────────────────
const SECTION_META = {
  predict:  { title: 'Run Prediction',    load: null },
  history:  { title: 'My Prediction History', load: loadHistory },
  machines: { title: 'Machine Health Status', load: loadMachines },
  alerts:   { title: 'Failure Alerts',    load: loadAlerts },
};

function initNav() {
  document.querySelectorAll('.nav-item[data-section]').forEach(item => {
    item.addEventListener('click', e => {
      e.preventDefault();
      switchSection(item.dataset.section);
      if (window.innerWidth < 768) closeSidebar();
    });
  });
}

function switchSection(name) {
  document.querySelectorAll('.section-panel').forEach(s => s.classList.add('hidden'));
  const panel = document.getElementById(`section-${name}`);
  if (panel) panel.classList.remove('hidden');
  document.querySelectorAll('.nav-item[data-section]').forEach(n =>
    n.classList.toggle('active', n.dataset.section === name));
  const meta = SECTION_META[name];
  document.getElementById('page-title').textContent = meta?.title || name;
  if (meta?.load) meta.load();
}

// ── Logout ────────────────────────────────────────────────────────────────────
function initLogout() {
  document.getElementById('logout-btn').addEventListener('click', async () => {
    try { await apiPost('/auth/logout/', { refresh: window.pmAuth?.refreshToken }); } catch (_) {}
    window.pmAuth = {};
    window.location.href = '/';
  });
}

// ── KPIs ──────────────────────────────────────────────────────────────────────
async function loadKPIs() {
  try {
    const d = await apiGet('/dashboard/operator-stats/');
    animateNumber('kpi-total',    d.total_predictions  ?? 0);
    animateNumber('kpi-today',    d.today_predictions  ?? 0);
    animateNumber('kpi-failures', d.total_failures     ?? 0);
    document.getElementById('kpi-rate').textContent = (d.failure_rate_percent ?? 0) + '%';
  } catch (e) { console.warn('KPIs:', e.message); }
}

function animateNumber(id, target) {
  const el = document.getElementById(id);
  if (!el) return;
  const dur = 600, start = performance.now();
  const from = parseInt(el.textContent) || 0;
  const raf = ts => {
    const p = Math.min((ts - start) / dur, 1);
    el.textContent = Math.round(from + (target - from) * easeOut(p)).toLocaleString();
    if (p < 1) requestAnimationFrame(raf);
  };
  requestAnimationFrame(raf);
}
function easeOut(t) { return 1 - Math.pow(1 - t, 3); }

// ── Alert badge ───────────────────────────────────────────────────────────────
async function loadAlertBadge() {
  try {
    const data = await apiGet('/predictions/alerts/?limit=5');
    const badge = document.getElementById('alert-count');
    if (badge && data.length > 0) {
      badge.textContent = data.length > 9 ? '9+' : data.length;
      badge.style.display = 'inline-flex';
    }
  } catch (_) {}
}

// ── Prediction form ───────────────────────────────────────────────────────────
function initPredictForm() {
  const form  = document.getElementById('predict-form');
  const btn   = document.getElementById('predict-btn');
  const errEl = document.getElementById('predict-error');
  if (!form) return;

  form.addEventListener('submit', async e => {
    e.preventDefault();
    errEl.style.display = 'none';

    const payload = buildPayload();
    const missing = validatePayload(payload);
    if (missing) { showError(errEl, missing); return; }

    setLoading(btn, true);
    try {
      const result = await apiPost('/predictions/predict/', payload);
      renderResult(result);
      loadKPIs();
      loadAlertBadge();
    } catch (err) {
      showError(errEl, err.message || 'Prediction failed — check server connection.');
    } finally {
      setLoading(btn, false);
    }
  });
}

function buildPayload() {
  return {
    machine_id:          (document.getElementById('machine_id')?.value.trim() || 'M-001'),
    machine_type:        document.getElementById('machine_type')?.value,
    air_temperature:     parseFloat(document.getElementById('air_temperature')?.value),
    process_temperature: parseFloat(document.getElementById('process_temperature')?.value),
    rotational_speed:    parseInt(document.getElementById('rotational_speed')?.value),
    torque:              parseFloat(document.getElementById('torque')?.value),
    tool_wear:           parseInt(document.getElementById('tool_wear')?.value),
  };
}

function validatePayload(p) {
  if (!p.machine_type)               return 'Please select a machine type.';
  if (isNaN(p.air_temperature))      return 'Air temperature is required.';
  if (isNaN(p.process_temperature))  return 'Process temperature is required.';
  if (isNaN(p.rotational_speed))     return 'Rotational speed is required.';
  if (isNaN(p.torque))               return 'Torque is required.';
  if (isNaN(p.tool_wear))            return 'Tool wear is required.';
  return null;
}

function setLoading(btn, loading) {
  btn.disabled = loading;
  btn.innerHTML = loading
    ? '<svg class="spin" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg> Running…'
    : '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><polygon points="5 3 19 12 5 21 5 3"/></svg> Run Prediction';
}

function showError(el, msg) {
  el.textContent = msg;
  el.style.display = 'block';
}

function renderResult(r) {
  document.getElementById('result-empty').style.display = 'none';
  const card = document.getElementById('result-card');
  card.style.display = 'flex';
  const isFailure = r.predicted_failure;
  card.className = 'result-card result-' + (isFailure ? 'failure' : 'healthy');

  document.getElementById('result-icon').innerHTML = isFailure
    ? '<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>'
    : '<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>';

  document.getElementById('result-status-text').textContent = isFailure ? 'Failure Detected' : 'Operating Normally';
  document.getElementById('result-failure-type').textContent = r.failure_type || '—';
  document.getElementById('result-machine-id').textContent  = r.machine_id;
  document.getElementById('result-health').textContent      = (r.health_status || '').replace(/_/g, ' ');
  document.getElementById('result-inference').textContent   = (r.inference_time_ms ?? '—') + ' ms';
  document.getElementById('result-confidence').textContent  = r.confidence_score != null ? (r.confidence_score * 100).toFixed(1) + '%' : '—';

  // entrance animation
  card.style.opacity = '0';
  card.style.transform = 'translateY(8px)';
  requestAnimationFrame(() => {
    card.style.transition = 'opacity 280ms ease, transform 280ms ease';
    card.style.opacity = '1';
    card.style.transform = 'translateY(0)';
  });
}

// ── History ───────────────────────────────────────────────────────────────────
async function loadHistory() {
  const tbody = document.getElementById('history-tbody');
  const empty = document.getElementById('history-empty');
  tbody.innerHTML = skeletonRows(7, 7);
  if (empty) empty.style.display = 'none';

  try {
    const data = await apiGet('/predictions/history/?limit=50');
    if (!data.length) {
      tbody.innerHTML = '';
      if (empty) empty.style.display = 'flex';
      return;
    }
    tbody.innerHTML = data.map(row => `
      <tr>
        <td><strong>${esc(row.machine_id)}</strong></td>
        <td>${esc(row.machine_type)}</td>
        <td class="num">${row.tool_wear ?? '—'} min</td>
        <td>${failureBadge(row.predicted_failure)}</td>
        <td>${esc(row.failure_type || '—')}</td>
        <td>${healthBadge(row.health_status)}</td>
        <td class="text-muted small">${formatDate(row.created_at)}</td>
      </tr>
    `).join('');
  } catch (e) {
    tbody.innerHTML = `<tr><td colspan="7" class="table-error">Could not load history — ${esc(e.message)}</td></tr>`;
  }
}

document.getElementById('refresh-history')?.addEventListener('click', loadHistory);

// ── Machines ──────────────────────────────────────────────────────────────────
async function loadMachines() {
  const grid = document.getElementById('machine-grid');
  grid.innerHTML = '<div class="skeleton-card"></div>'.repeat(4);

  try {
    const data = await apiGet('/machines/status/');
    if (!data.length) {
      grid.innerHTML = '<div class="empty-grid-msg">No machines registered yet.</div>';
      return;
    }
    grid.innerHTML = data.map(m => `
      <article class="machine-card machine-${esc(m.current_health_status)}" tabindex="0">
        <div class="machine-card-header">
          <span class="machine-id">${esc(m.machine_id)}</span>
          <span class="health-dot health-dot-${esc(m.current_health_status)}" title="${esc(m.current_health_status.replace(/_/g,' '))}"></span>
        </div>
        <div class="machine-name">${esc(m.name)}</div>
        <div class="machine-meta">${esc(m.machine_type)} type · ${esc(m.location)}</div>
        <div class="machine-status-label">${esc(m.current_health_status.replace(/_/g,' '))}</div>
        <div class="machine-last">${m.last_prediction_at ? 'Last: ' + formatDate(m.last_prediction_at) : 'No checks yet'}</div>
        <div class="machine-footer">
          <span class="text-muted small">${esc(m.failure_count ?? 0)} failures logged</span>
        </div>
      </article>
    `).join('');
  } catch (e) {
    grid.innerHTML = `<div class="table-error">Failed to load machines — ${esc(e.message)}</div>`;
  }
}

document.getElementById('refresh-machines')?.addEventListener('click', loadMachines);

// ── Alerts ────────────────────────────────────────────────────────────────────
async function loadAlerts() {
  const list  = document.getElementById('alerts-list');
  const empty = document.getElementById('alerts-empty');
  list.innerHTML = '<div class="table-empty">Loading alerts…</div>';
  if (empty) empty.style.display = 'none';

  try {
    const data = await apiGet('/predictions/alerts/?limit=20');
    if (!data.length) {
      list.innerHTML = '';
      if (empty) empty.style.display = 'flex';
      return;
    }
    list.innerHTML = data.map(a => `
      <div class="alert-item alert-${esc(a.health_status)}">
        <div class="alert-icon" aria-hidden="true">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
            <line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>
          </svg>
        </div>
        <div class="alert-body">
          <div class="alert-title">${esc(a.failure_type)} — <strong>${esc(a.machine_id)}</strong></div>
          <div class="alert-meta">Logged by <strong>${esc(a.username)}</strong> · ${formatDate(a.created_at)}</div>
          <div class="alert-readings">
            Air: ${a.air_temperature}K · Process: ${a.process_temperature}K ·
            RPM: ${a.rotational_speed} · Torque: ${a.torque}Nm · Wear: ${a.tool_wear}min
          </div>
        </div>
        <div class="alert-right">
          ${healthBadge(a.health_status)}
          <div class="alert-confidence small text-muted">${a.confidence_score != null ? (a.confidence_score * 100).toFixed(0) + '% conf.' : ''}</div>
        </div>
      </div>
    `).join('');
  } catch (e) {
    list.innerHTML = `<div class="table-error">Failed to load alerts — ${esc(e.message)}</div>`;
  }
}

document.getElementById('refresh-alerts')?.addEventListener('click', loadAlerts);

// ── Helpers ───────────────────────────────────────────────────────────────────
function esc(str) {
  return String(str ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function formatDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

function failureBadge(val) {
  return val
    ? '<span class="badge badge-danger">Yes</span>'
    : '<span class="badge badge-success">No</span>';
}

function healthBadge(status) {
  const cls = {
    healthy: 'badge-success', at_risk: 'badge-warning',
    critical: 'badge-danger', offline: 'badge-muted',
  };
  return `<span class="badge ${cls[status] || 'badge-muted'}">${esc((status || '').replace(/_/g,' '))}</span>`;
}

function skeletonRows(rows, cols) {
  return Array.from({ length: rows }, () =>
    `<tr>${Array.from({ length: cols }, () =>
      `<td><div class="skeleton skeleton-text"></div></td>`).join('')}</tr>`
  ).join('');
}
