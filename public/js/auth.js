document.addEventListener('DOMContentLoaded', () => {
  const user = getUser();
  if (getToken() && user) {
    if (user.role === 'patient') {
      window.location.href = '/patient-portal.html';
    } else if (user.role === 'pharmacist') {
      window.location.href = '/pharmacy.html';
    } else {
      window.location.href = '/dashboard.html';
    }
    return;
  }

  const form = document.getElementById('loginForm');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('loginBtn');
    const errEl = document.getElementById('loginError');
    errEl.classList.add('hidden');
    errEl.textContent = '';

    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value;

    if (!username) {
      errEl.textContent = 'Please enter your username.';
      errEl.classList.remove('hidden');
      document.getElementById('username').focus();
      return;
    }
    if (!password) {
      errEl.textContent = 'Please enter your password.';
      errEl.classList.remove('hidden');
      document.getElementById('password').focus();
      return;
    }

    btn.disabled = true;
    const originalText = btn.innerHTML;
    btn.innerHTML = '<i class="ri-loader-4-line ri-spin"></i> Signing in...';

    try {
      const data = await apiRequest('/auth/login', {
        method: 'POST',
        body: {
          username,
          password
        }
      });

      setToken(data.token);
      setUser(data.user);

      showNotification(`Welcome back, ${data.user.firstName}!`, 'success');

      setTimeout(() => {
        if (data.user.role === 'patient') {
          window.location.href = '/patient-portal.html';
        } else if (data.user.role === 'pharmacist') {
          window.location.href = '/pharmacy.html';
        } else {
          window.location.href = '/dashboard.html';
        }
      }, 400);

    } catch (err) {
      errEl.textContent = err.message || 'Invalid username or password';
      errEl.classList.remove('hidden');
      btn.disabled = false;
      btn.innerHTML = originalText;
    }
  });
});
