const API_BASE = '/api';

function getToken() { return localStorage.getItem('token'); }
function setToken(t) { localStorage.setItem('token', t); }
function getUser() { try { return JSON.parse(localStorage.getItem('user')); } catch { return null; } }
function setUser(u) { localStorage.setItem('user', JSON.stringify(u)); }

async function apiRequest(endpoint, options = {}) {
  const token = getToken();
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const config = { ...options, headers: { ...headers, ...(options.headers || {}) } };
  if (options.body && typeof options.body === 'object') config.body = JSON.stringify(options.body);
  try {
    const res = await fetch(`${API_BASE}${endpoint}`, config);
    const data = await res.json();
    if (!res.ok) {
      if (res.status === 401) { localStorage.clear(); window.location.href = '/index.html'; return; }
      throw new Error(data.message || 'Request failed');
    }
    return data;
  } catch (err) { throw err; }
}

function showNotification(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  
  const iconMap = {
    success: 'ri-checkbox-circle-fill',
    error: 'ri-error-warning-fill',
    warning: 'ri-alert-fill',
    info: 'ri-information-fill'
  };
  const icon = iconMap[type] || 'ri-information-fill';

  toast.innerHTML = `<i class="${icon}"></i> <span>${message}</span>`;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(100%)';
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}

function checkAuth() {
  if (!getToken()) { window.location.href = '/index.html'; return false; }
  return true;
}

function logout() {
  localStorage.clear();
  window.location.href = '/index.html';
}

function formatDate(d) {
  if (!d) return '-';
  return new Date(d).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

function formatDateTime(d) {
  if (!d) return '-';
  return new Date(d).toLocaleString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function formatCurrency(n) {
  return '$' + (Number(n) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function calcAge(dob) {
  if (!dob) return '-';
  return Math.floor((Date.now() - new Date(dob)) / (365.25 * 86400000));
}

function badge(status) {
  const map = {
    'active': 'badge-active', 'Available': 'badge-active', 'Scheduled': 'badge-scheduled',
    'inactive': 'badge-inactive', 'Cancelled': 'badge-cancelled', 'Discontinued': 'badge-discontinued',
    'Pending': 'badge-pending', 'on-leave': 'badge-on-leave',
    'Completed': 'badge-completed', 'Paid': 'badge-paid',
    'Confirmed': 'badge-confirmed', 'In Progress': 'badge-in-progress',
    'No Show': 'badge-no-show', 'Out of Stock': 'badge-out-of-stock',
    'Expired': 'badge-expired', 'Partially Paid': 'badge-partially-paid',
    'Refunded': 'badge-refunded', 'deceased': 'badge-no-show',
    'Active': 'badge-active'
  };
  const cls = map[status] || 'badge-pending';
  return `<span class="badge ${cls}"><span class="badge-dot"></span>${status}</span>`;
}

function getAvatar(name, size = '') {
  if (!name) return '';
  const parts = name.trim().split(/\s+/);
  const initials = ((parts[0]?.[0] || '') + (parts[1]?.[0] || '')).toUpperCase() || 'P';
  const colors = [
    'avatar-blue', 'avatar-emerald', 'avatar-purple', 'avatar-amber', 'avatar-teal', 'avatar-indigo', 'avatar-rose'
  ];
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  const colorClass = colors[Math.abs(hash) % colors.length];
  return `<span class="user-avatar-chip ${colorClass} ${size}">${initials}</span>`;
}

function openModal(id) {
  const el = document.getElementById(id);
  if (el) {
    el.classList.add('active');
    document.body.style.overflow = 'hidden';
  }
}

function closeModal(id) {
  const el = document.getElementById(id);
  if (el) {
    el.classList.remove('active');
    document.body.style.overflow = '';
  }
}

function renderPagination(containerId, pagination, cb) {
  const el = document.getElementById(containerId);
  if (!el || !pagination) return;
  const { page, pages, total } = pagination;
  if (pages <= 1) { el.innerHTML = ''; return; }
  let html = `<button ${page <= 1 ? 'disabled' : ''} data-page="${page - 1}"><i class="ri-arrow-left-s-line"></i> Prev</button>`;
  let s = Math.max(1, page - 2), e = Math.min(pages, s + 4);
  for (let i = s; i <= e; i++) html += `<button class="${i === page ? 'active' : ''}" data-page="${i}">${i}</button>`;
  html += `<button ${page >= pages ? 'disabled' : ''} data-page="${page + 1}">Next <i class="ri-arrow-right-s-line"></i></button>`;
  html += `<span class="page-info">Page ${page} of ${pages} (${total} total)</span>`;
  el.innerHTML = html;
  el.querySelectorAll('button[data-page]').forEach(b => b.addEventListener('click', () => {
    const p = +b.dataset.page;
    if (p >= 1 && p <= pages) cb(p);
  }));
}

function debounce(fn, delay = 350) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), delay);
  };
}
