// ==========================================================
// public/js/auth.js — Login & Signup Toggle Page Logic
// ==========================================================

document.addEventListener('DOMContentLoaded', () => {
  const user = getCurrentUser();
  if (user && getToken()) {
    window.location.href = user.role === 'admin' ? 'admin.html' : 'profile.html';
    return;
  }

  const loginTab = document.getElementById('tab-login');
  const signupTab = document.getElementById('tab-signup');
  const loginForm = document.getElementById('login-form');
  const signupForm = document.getElementById('signup-form');
  const alertBox = document.getElementById('auth-alert');
  const interestGrid = document.getElementById('signup-interests');

  // Render interest checkboxes dynamically from shared INTEREST_OPTIONS
  if (interestGrid) {
    interestGrid.innerHTML = INTEREST_OPTIONS.map(
      (opt) => `
        <label class="check-pill">
          <input type="checkbox" name="interests" value="${escapeHtml(opt.value)}" />
          <span>${escapeHtml(opt.label)}</span>
        </label>
      `
    ).join('');
  }

  function showAlert(msg, type = 'error') {
    alertBox.textContent = msg;
    alertBox.className = `alert alert-${type}`;
    alertBox.classList.remove('hidden');
  }

  function clearAlert() {
    alertBox.classList.add('hidden');
  }

  function switchMode(mode) {
    clearAlert();
    if (mode === 'signup') {
      signupTab.classList.add('active');
      loginTab.classList.remove('active');
      signupForm.classList.remove('hidden');
      loginForm.classList.add('hidden');
    } else {
      loginTab.classList.add('active');
      signupTab.classList.remove('active');
      loginForm.classList.remove('hidden');
      signupForm.classList.add('hidden');
    }
  }

  loginTab.addEventListener('click', () => switchMode('login'));
  signupTab.addEventListener('click', () => switchMode('signup'));

  // Support ?mode=signup query param
  const params = new URLSearchParams(window.location.search);
  if (params.get('mode') === 'signup') {
    switchMode('signup');
  }

  // Handle Login Submit
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearAlert();

    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;
    const submitBtn = loginForm.querySelector('button[type="submit"]');

    submitBtn.disabled = true;
    submitBtn.textContent = 'Logging in...';

    try {
      const data = await apiFetch('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password })
      });

      saveSession(data.token, data.user);
      showToast(data.message || 'Logged in successfully!', 'success');

      const nextUrl = params.get('next');
      if (nextUrl && !nextUrl.startsWith('http')) {
        window.location.href = nextUrl;
      } else {
        window.location.href = data.user.role === 'admin' ? 'admin.html' : 'profile.html';
      }
    } catch (err) {
      showAlert(err.message, 'error');
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Sign In';
    }
  });

  // Handle Student Signup Submit
  signupForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearAlert();

    const name = document.getElementById('signup-name').value.trim();
    const email = document.getElementById('signup-email').value.trim();
    const password = document.getElementById('signup-password').value;
    const branch = document.getElementById('signup-branch').value;
    const year = document.getElementById('signup-year').value;
    const interests = Array.from(
      signupForm.querySelectorAll('input[name="interests"]:checked')
    ).map((el) => el.value);

    const submitBtn = signupForm.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Creating account...';

    try {
      const data = await apiFetch('/api/auth/signup', {
        method: 'POST',
        body: JSON.stringify({ name, email, password, branch, year, interests })
      });

      saveSession(data.token, data.user);
      showToast(data.message || 'Account created!', 'success');
      window.location.href = 'profile.html';
    } catch (err) {
      showAlert(err.message, 'error');
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Create Student Account';
    }
  });

  // Quick fill buttons for demo credentials
  document.getElementById('fill-student-btn')?.addEventListener('click', () => {
    switchMode('login');
    document.getElementById('login-email').value = 'student@abes.ac.in';
    document.getElementById('login-password').value = 'Student@123';
  });

  document.getElementById('fill-admin-btn')?.addEventListener('click', () => {
    switchMode('login');
    document.getElementById('login-email').value = 'admin@abes.ac.in';
    document.getElementById('login-password').value = 'Admin@123';
  });
});
