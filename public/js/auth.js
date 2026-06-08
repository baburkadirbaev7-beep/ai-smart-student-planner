// public/js/auth.js — Frontend authentication logic (email-based with forgot/reset password)

(function() {

  // ── Show auth screen ──────────────────────────────────────────
  window.showAuthScreen = function() {
    document.getElementById('authScreen').style.display = 'flex';
    document.getElementById('app').style.display        = 'none';
    document.getElementById('verifyBanner').style.display = 'none';

    // Intercept reset password token if present in URL
    const params = new URLSearchParams(window.location.search);
    const resetToken = params.get('reset_token');
    if (resetToken) {
      document.getElementById('resetTokenInput').value = resetToken;
      // Clean URL parameter without reload
      const cleanUrl = window.location.pathname;
      window.history.replaceState({}, '', cleanUrl);
      switchAuthTab('reset');
    } else {
      switchAuthTab('login');
    }
    applyLang(window.currentLang);
  };

  // ── Hide auth screen (show main app) ──────────────────────────
  window.hideAuthScreen = function(userData) {
    document.getElementById('authScreen').style.display = 'none';
    document.getElementById('app').style.display        = 'flex';

    if (userData) {
      const nameEl   = document.getElementById('sidebarUsername');
      const avatarEl = document.getElementById('sidebarAvatar');
      const emailEl  = document.getElementById('sidebarEmail');

      const displayName = userData.full_name || userData.email || 'Student';
      const initial     = displayName.charAt(0).toUpperCase();

      if (nameEl)   nameEl.textContent   = displayName;
      if (avatarEl) avatarEl.textContent = initial;
      if (emailEl)  emailEl.textContent  = userData.email || '';
    }
  };

  // ── Show verification banner (hide forms) ─────────────────────
  function showVerifyBanner() {
    document.getElementById('loginForm').style.display    = 'none';
    document.getElementById('registerForm').style.display = 'none';
    document.getElementById('forgotForm').style.display   = 'none';
    document.getElementById('resetForm').style.display    = 'none';
    document.getElementById('verifyBanner').style.display = 'flex';
    clearAuthError();
    applyLang(window.currentLang);
  }

  // ── Switch between login / register / forgot / reset tabs ──────
  window.switchAuthTab = function(tab) {
    const loginForm    = document.getElementById('loginForm');
    const registerForm = document.getElementById('registerForm');
    const forgotForm   = document.getElementById('forgotForm');
    const resetForm    = document.getElementById('resetForm');
    const verifyBanner = document.getElementById('verifyBanner');
    const loginTab     = document.getElementById('loginTab');
    const registerTab  = document.getElementById('registerTab');
    const authTabs     = document.querySelector('.auth-tabs');

    verifyBanner.style.display = 'none';
    loginForm.style.display    = 'none';
    registerForm.style.display = 'none';
    forgotForm.style.display   = 'none';
    resetForm.style.display    = 'none';

    if (authTabs) authTabs.style.display = 'flex'; // Show tabs by default

    if (tab === 'login') {
      loginForm.style.display    = 'block';
      loginTab.classList.add('active');
      registerTab.classList.remove('active');
    } else if (tab === 'register') {
      registerForm.style.display = 'block';
      registerTab.classList.add('active');
      loginTab.classList.remove('active');
    } else if (tab === 'forgot') {
      forgotForm.style.display   = 'block';
      if (authTabs) authTabs.style.display = 'none'; // Hide tabs
    } else if (tab === 'reset') {
      resetForm.style.display    = 'block';
      if (authTabs) authTabs.style.display = 'none'; // Hide tabs
    }
    clearAuthError();
  };

  // ── Display auth error ────────────────────────────────────────
  function showAuthError(msg) {
    const el = document.getElementById('authError');
    if (el) { el.textContent = msg; el.style.display = 'block'; }
  }

  function clearAuthError() {
    const el = document.getElementById('authError');
    if (el) { el.textContent = ''; el.style.display = 'none'; }
  }

  // ── Login ─────────────────────────────────────────────────────
  async function handleLogin(e) {
    e.preventDefault();
    clearAuthError();
    const btn      = document.getElementById('loginSubmitBtn');
    const email    = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;

    if (!email || !password) {
      showAuthError(window.t('email_label') + ' / ' + window.t('password_label') + ' required');
      return;
    }

    btn.disabled    = true;
    btn.textContent = '…';

    try {
      const res  = await fetch('/api/auth/login', {
        method:      'POST',
        headers:     { 'Content-Type': 'application/json' },
        credentials: 'include',
        body:        JSON.stringify({ email, password })
      });
      const data = await res.json();

      if (res.status === 403 && data.unverified) {
        showAuthError(window.t('login_unverified'));
        return;
      }

      if (!res.ok || !data.success) throw new Error(data.message);

      hideAuthScreen(data.data);
      window.bootstrapApp(data.data);
    } catch (err) {
      showAuthError(err.message);
    } finally {
      btn.disabled    = false;
      btn.textContent = window.t('login_btn');
    }
  }

  // ── Register ──────────────────────────────────────────────────
  async function handleRegister(e) {
    e.preventDefault();
    clearAuthError();
    const btn       = document.getElementById('registerSubmitBtn');
    const full_name = document.getElementById('regFullName').value.trim();
    const email     = document.getElementById('regEmail').value.trim();
    const password  = document.getElementById('regPassword').value;
    const confirm   = document.getElementById('regConfirm').value;

    if (password !== confirm) {
      showAuthError(window.t('confirm_pw_label') + ': passwords do not match');
      return;
    }

    btn.disabled    = true;
    btn.textContent = '…';

    try {
      const res  = await fetch('/api/auth/register', {
        method:      'POST',
        headers:     { 'Content-Type': 'application/json' },
        credentials: 'include',
        body:        JSON.stringify({ email, full_name, password })
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message);

      showVerifyBanner();
    } catch (err) {
      showAuthError(err.message);
    } finally {
      btn.disabled    = false;
      btn.textContent = window.t('register_btn');
    }
  }

  // ── Forgot Password ───────────────────────────────────────────
  async function handleForgot(e) {
    e.preventDefault();
    clearAuthError();
    const btn   = document.getElementById('forgotSubmitBtn');
    const email = document.getElementById('forgotEmail').value.trim();

    btn.disabled = true;
    btn.textContent = '…';

    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, lang: window.currentLang })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message);

      toast.success(data.message);
      switchAuthTab('login');
    } catch (err) {
      showAuthError(err.message);
    } finally {
      btn.disabled = false;
      btn.textContent = window.t('forgot_submit_btn');
    }
  }

  // ── Reset Password ────────────────────────────────────────────
  async function handleReset(e) {
    e.preventDefault();
    clearAuthError();
    const btn      = document.getElementById('resetSubmitBtn');
    const password = document.getElementById('resetPassword').value;
    const confirm  = document.getElementById('resetConfirm').value;
    const token    = document.getElementById('resetTokenInput').value;

    if (password !== confirm) {
      showAuthError(window.t('confirm_pw_label') + ': passwords do not match');
      return;
    }

    btn.disabled = true;
    btn.textContent = '…';

    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password, lang: window.currentLang })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message);

      toast.success(data.message);
      switchAuthTab('login');
    } catch (err) {
      showAuthError(err.message);
    } finally {
      btn.disabled = false;
      btn.textContent = window.t('reset_submit_btn');
    }
  }

  // ── Logout ────────────────────────────────────────────────────
  window.handleLogout = async function() {
    try {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
    } catch {}
    localStorage.removeItem('ai_study_tip');
    localStorage.removeItem('ai_study_tip_time');
    if (window.toast) toast.success(window.t('toast_logged_out'));
    setTimeout(() => showAuthScreen(), 800);
  };

  // ── Handle ?verified= URL param on page load ──────────────────
  function handleVerifyParam() {
    const params = new URLSearchParams(window.location.search);
    const v = params.get('verified');
    if (!v) return;

    const cleanUrl = window.location.pathname;
    window.history.replaceState({}, '', cleanUrl);

    setTimeout(() => {
      if (!window.toast) return;
      if (v === '1') {
        toast.success(window.t('verify_success'));
      } else if (v === 'already') {
        toast.info(window.t('verify_already'));
      } else if (v === 'error') {
        toast.error(window.t('verify_error'));
      }
    }, 600);
  }

  // ── Bind events on DOM ready ──────────────────────────────────
  document.addEventListener('DOMContentLoaded', () => {
    // Tab switchers
    document.getElementById('loginTab')?.addEventListener('click', () => switchAuthTab('login'));
    document.getElementById('registerTab')?.addEventListener('click', () => switchAuthTab('register'));

    // Switch links
    document.getElementById('switchToRegister')?.addEventListener('click', (e) => { e.preventDefault(); switchAuthTab('register'); });
    document.getElementById('switchToLogin')?.addEventListener('click', (e) => { e.preventDefault(); switchAuthTab('login'); });
    document.getElementById('switchToForgot')?.addEventListener('click', (e) => { e.preventDefault(); switchAuthTab('forgot'); });
    document.getElementById('switchToLoginFromForgot')?.addEventListener('click', (e) => { e.preventDefault(); switchAuthTab('login'); });
    document.getElementById('switchToLoginFromReset')?.addEventListener('click', (e) => { e.preventDefault(); switchAuthTab('login'); });

    // Forms
    document.getElementById('loginForm')?.addEventListener('submit', handleLogin);
    document.getElementById('registerForm')?.addEventListener('submit', handleRegister);
    document.getElementById('forgotForm')?.addEventListener('submit', handleForgot);
    document.getElementById('resetForm')?.addEventListener('submit', handleReset);

    // Logout button
    document.getElementById('logoutBtn')?.addEventListener('click', window.handleLogout);

    // Handle verification redirect
    handleVerifyParam();
  });

})();
