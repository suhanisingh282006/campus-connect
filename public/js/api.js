// ==========================================================
// public/js/api.js — Shared Fetch Wrapper, Navbar, Theme & Helpers
// Saare HTML pages isi file ko sabse pehle load karte hain.
// JWT automatically Authorization header mein attach hota hai.
// ==========================================================

const TOKEN_KEY = 'cc_abes_token';
const USER_KEY = 'cc_abes_user';
const THEME_KEY = 'cc_abes_theme';

// All interest tags offered in Signup & Profile selector
const INTEREST_OPTIONS = [
  { value: 'coding', label: 'Coding' },
  { value: 'ai-ml', label: 'AI / ML' },
  { value: 'robotics', label: 'Robotics' },
  { value: 'gaming', label: 'Gaming / AR-VR' },
  { value: 'entrepreneurship', label: 'Entrepreneurship' },
  { value: 'dance', label: 'Dance' },
  { value: 'music', label: 'Music' },
  { value: 'drama', label: 'Drama / Theatre' },
  { value: 'literature', label: 'Literature & Debate' },
  { value: 'photography', label: 'Photography' },
  { value: 'design', label: 'Design / Arts' },
  { value: 'sports', label: 'Sports' },
  { value: 'social-service', label: 'Social Service' },
  { value: 'yoga', label: 'Yoga & Wellness' }
];

// ==================== Auth Storage Helpers ====================
function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

function getCurrentUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveSession(token, user) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

function logout() {
  clearSession();
  window.location.href = 'index.html';
}

// ==================== Reusable API Fetch Wrapper ====================
async function apiFetch(endpoint, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };

  const token = getToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(endpoint, {
    ...options,
    headers
  });

  let data = {};
  try {
    data = await response.json();
  } catch {
    data = {};
  }

  if (!response.ok) {
    const error = new Error(data.error || `Request failed (${response.status})`);
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
}

// ==================== Security & Formatting Helpers ====================
function escapeHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function safeUrl(url) {
  if (!url) return '';
  const trimmed = String(url).trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return '';
}

function getCategoryBadgeClass(category) {
  switch (category) {
    case 'Technical':
      return 'badge-technical';
    case 'Cultural':
      return 'badge-cultural';
    case 'Sports':
      return 'badge-sports';
    case 'Social Service':
      return 'badge-social';
    default:
      return 'badge-previous';
  }
}

function formatDate(isoString, includeTime = true) {
  if (!isoString) return 'Date TBA';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;

  const opts = {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  };
  if (includeTime) {
    opts.hour = '2-digit';
    opts.minute = '2-digit';
  }
  return date.toLocaleString('en-IN', opts);
}

// Toast Notification
let toastTimer = null;
function showToast(message, type = 'info') {
  let toast = document.getElementById('app-toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'app-toast';
    toast.className = 'toast';
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.className = `toast show ${type}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.className = 'toast';
  }, 3400);
}

// ==================== Dark / Light Theme ====================
function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem(THEME_KEY, theme);
  const btn = document.getElementById('theme-toggle-btn');
  if (btn) {
    btn.setAttribute('aria-label', theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
    btn.innerHTML =
      theme === 'dark'
        ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>'
        : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
  }
}

function initTheme() {
  const saved = localStorage.getItem(THEME_KEY) || 'light';
  applyTheme(saved);
}

function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme') || 'light';
  applyTheme(current === 'dark' ? 'light' : 'dark');
}

// ==================== Dynamic Shared Navbar ====================
function renderNavbar() {
  const header = document.getElementById('navbar');
  if (!header) return;

  const user = getCurrentUser();
  const path = window.location.pathname.split('/').pop() || 'index.html';

  const isActive = (files) => (files.includes(path) ? 'active' : '');

  let authLinks = '';
  if (user) {
    authLinks = `
      <a href="registrations.html" class="${isActive(['registrations.html'])}">My Tickets</a>
      <a href="profile.html" class="${isActive(['profile.html'])}">Profile</a>
      ${user.role === 'admin' ? `<a href="admin.html" class="${isActive(['admin.html'])}">Admin</a>` : ''}
      <button type="button" class="nav-btn" id="logout-btn">Logout</button>
    `;
  } else {
    authLinks = `<a href="login.html" class="nav-cta">Login / Signup</a>`;
  }

  header.className = 'navbar';
  header.innerHTML = `
    <div class="container nav-inner">
      <a href="index.html" class="brand">
        <span class="brand-mark">CC</span>
        <span>
          Campus Connect
          <span class="brand-sub">ABESEC Ghaziabad</span>
        </span>
      </a>

      <button type="button" class="nav-toggle" id="nav-toggle-btn" aria-label="Toggle Menu">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <line x1="3" y1="6" x2="21" y2="6"/>
          <line x1="3" y1="12" x2="21" y2="12"/>
          <line x1="3" y1="18" x2="21" y2="18"/>
        </svg>
      </button>

      <nav class="nav-links" id="nav-links">
        <a href="index.html" class="${isActive(['index.html', ''])}">Home</a>
        <a href="clubs.html" class="${isActive(['clubs.html', 'club-detail.html'])}">Clubs</a>
        <a href="events.html" class="${isActive(['events.html', 'event-detail.html'])}">Events</a>
        ${authLinks}
        <button type="button" class="theme-btn" id="theme-toggle-btn" title="Toggle Dark/Light Theme"></button>
      </nav>
    </div>
  `;

  applyTheme(localStorage.getItem(THEME_KEY) || 'light');

  const toggleBtn = document.getElementById('nav-toggle-btn');
  const navLinks = document.getElementById('nav-links');
  if (toggleBtn && navLinks) {
    toggleBtn.addEventListener('click', () => navLinks.classList.toggle('open'));
  }

  const themeBtn = document.getElementById('theme-toggle-btn');
  if (themeBtn) {
    themeBtn.addEventListener('click', toggleTheme);
  }

  const logoutBtn = document.getElementById('logout-btn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', logout);
  }
}

// Render shared footer
function renderFooter() {
  const footer = document.getElementById('footer');
  if (!footer) return;
  footer.className = 'footer';
  footer.innerHTML = `
    <div class="container footer-inner">
      <div>
        <strong>Campus Connect — ABESEC</strong> · One Campus. Every Club. Every Opportunity.
      </div>
      <div class="footer-links">
        <a href="clubs.html">Clubs Directory</a>
        <a href="events.html">Events Hub</a>
        <a href="registrations.html">My QR Tickets</a>
        <a href="https://www.abes.ac.in" target="_blank" rel="noopener">abes.ac.in</a>
      </div>
    </div>
  `;
}

// Refresh user info silently if token exists
async function syncSessionIfPresent() {
  if (!getToken()) return;
  try {
    const data = await apiFetch('/api/auth/me');
    if (data.user) {
      localStorage.setItem(USER_KEY, JSON.stringify(data.user));
    }
  } catch (err) {
    if (err.status === 401) {
      clearSession();
      renderNavbar();
    }
  }
}

// Auto-initialize theme, navbar & footer immediately
initTheme();
document.addEventListener('DOMContentLoaded', () => {
  renderNavbar();
  renderFooter();
  syncSessionIfPresent();
});

// Download base64 QR image cleanly
function downloadQrCode(dataUrl, ticketCode) {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = `${ticketCode || 'campus-connect-ticket'}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
