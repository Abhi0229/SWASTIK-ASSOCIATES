/* ============================================================
   admin-login.js — Admin Login Controller (CSP-safe)
   ============================================================ */

(function () {
  const token = localStorage.getItem('swastik_token');
  if (token) {
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      if (!payload.exp || (payload.exp * 1000) > Date.now()) {
        window.location.href = 'admin-dashboard.html';
        return;
      }
      localStorage.removeItem('swastik_token');
    } catch {
      localStorage.removeItem('swastik_token');
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('loginForm');
    if (form) form.addEventListener('submit', handleLogin);
  });

  async function handleLogin(e) {
    e.preventDefault();
    const btn = document.getElementById('loginBtn');
    const err = document.getElementById('loginError');
    btn.disabled = true;
    btn.textContent = 'Signing in…';
    err.style.display = 'none';

    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      const data = await res.json();
      if (res.ok && data.success && data.token) {
        localStorage.setItem('swastik_token', data.token);
        window.location.href = 'admin-dashboard.html';
        return;
      }
      err.textContent = '❌ ' + (data.message || 'Invalid credentials.');
      err.style.display = 'block';
    } catch (error) {
      err.textContent = '❌ Server error. Please make sure the backend is running.';
      err.style.display = 'block';
    }

    btn.disabled = false;
    btn.textContent = 'Sign In →';
  }
})();
