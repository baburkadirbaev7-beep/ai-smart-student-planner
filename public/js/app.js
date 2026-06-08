// public/js/app.js — SPA router, translations, theme, auth check, shared utils
// ═══════════════════════════════════════════════════════════════════════════════

// ── 1. COMPLETE TRANSLATIONS DICTIONARY ─────────────────────────────────────

// Translations and i18n helper functions are loaded from public/js/lang.js
;

// ── 3. THEME SYSTEM ──────────────────────────────────────────────────────────
window.currentTheme = localStorage.getItem('studyai_theme') || 'dark';

window.applyTheme = function(theme) {
  window.currentTheme = theme;
  localStorage.setItem('studyai_theme', theme);
  document.documentElement.setAttribute('data-theme', theme);

  // Update all theme toggle buttons
  document.querySelectorAll('.theme-toggle-btn').forEach(btn => {
    btn.textContent       = theme === 'dark' ? '☀️' : '🌙';
    btn.title             = window.t(theme === 'dark' ? 'theme_light' : 'theme_dark');
    btn.setAttribute('aria-label', window.t(theme === 'dark' ? 'theme_light' : 'theme_dark'));
  });
};

window.toggleTheme = function() {
  window.applyTheme(window.currentTheme === 'dark' ? 'light' : 'dark');
};

// Apply theme immediately (before DOM ready) to avoid flash
(function() {
  const saved = localStorage.getItem('studyai_theme') || 'dark';
  document.documentElement.setAttribute('data-theme', saved);
})();

// ── 4. GLOBAL APP STATE ──────────────────────────────────────────────────────
window.appState = {
  subjects:    [],
  currentView: 'dashboard',
  user:        null,
};

// ── 5. TOAST NOTIFICATION SYSTEM ─────────────────────────────────────────────
window.toast = {
  show(message, type = 'info', duration = 3500) {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    const icons = { success: '✓', error: '✕', info: 'ℹ' };
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.innerHTML = `<span class="toast-icon">${icons[type] || icons.info}</span><span>${message}</span>`;
    container.appendChild(el);
    setTimeout(() => {
      el.classList.add('hiding');
      el.addEventListener('animationend', () => el.remove(), { once: true });
    }, duration);
  },
  success: (msg) => window.toast.show(msg, 'success'),
  error:   (msg) => window.toast.show(msg, 'error'),
  info:    (msg) => window.toast.show(msg, 'info'),
};

// ── 6. VIEW REGISTRY ─────────────────────────────────────────────────────────
const views = {
  dashboard: { titleKey: 'nav_dashboard', render: () => window.renderDashboard() },
  tasks:     { titleKey: 'nav_tasks',     render: () => window.renderTasks()     },
  subjects:  { titleKey: 'nav_subjects',  render: () => window.renderSubjects()  },
  sessions:  { titleKey: 'nav_timer',     render: () => window.renderSessions()  },
  'ai-chat': { titleKey: 'nav_ai',        render: () => window.renderAIChat()    },
};

// ── 7. ROUTER ─────────────────────────────────────────────────────────────────
function navigateTo(viewName) {
  if (!views[viewName]) viewName = 'dashboard';

  document.querySelectorAll('.nav-item').forEach(el => {
    el.classList.toggle('active', el.dataset.view === viewName);
  });

  const breadcrumb = document.getElementById('breadcrumb');
  if (breadcrumb) breadcrumb.textContent = window.t(views[viewName].titleKey);

  window.location.hash   = viewName;
  appState.currentView   = viewName;

  const container = document.getElementById('viewContainer');
  if (!container) return;
  container.style.opacity   = '0';
  container.style.transform = 'translateY(8px)';

  setTimeout(() => {
    views[viewName].render();
    container.style.transition = 'opacity 0.25s ease, transform 0.25s ease';
    container.style.opacity    = '1';
    container.style.transform  = 'translateY(0)';
  }, 80);

  document.getElementById('sidebar')?.classList.remove('mobile-open');
}

// ── 8. CLOCK ─────────────────────────────────────────────────────────────────
function startClock() {
  const el = document.getElementById('topbarTime');
  if (!el) return;
  function tick() {
    const now  = new Date();
    const loc  = { ru: 'ru-RU', uz: 'uz-UZ' }[window.currentLang] || 'en-US';
    const time = now.toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit', hour12: false });
    const date = now.toLocaleDateString(loc, { weekday: 'short', month: 'short', day: 'numeric' });
    el.textContent = `${date} · ${time}`;
  }
  tick();
  setInterval(tick, 1000);
}

// ── 9. SHARED DATE HELPERS ────────────────────────────────────────────────────
window.formatDate = function(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (isNaN(d)) return '—';
  const loc = { ru: 'ru-RU', uz: 'uz-UZ' }[window.currentLang] || 'en-US';
  return d.toLocaleDateString(loc, { month: 'short', day: 'numeric', year: 'numeric' });
};

window.isOverdue = function(dateStr, status) {
  if (!dateStr || status === 'completed') return false;
  return new Date(dateStr) < new Date(new Date().toDateString());
};

window.daysUntil = function(dateStr) {
  if (!dateStr) return null;
  return Math.round((new Date(dateStr) - new Date(new Date().toDateString())) / 86400000);
};

window.daysUntilLabel = function(dateStr) {
  const d = window.daysUntil(dateStr);
  if (d === null) return '';
  if (d < 0)   return `${Math.abs(d)} ${window.t('day_overdue')}`;
  if (d === 0) return window.t('due_today');
  if (d === 1) return window.t('due_tomorrow');
  return `${window.t('due_in')} ${d} ${window.t('days')}`;
};

// ── 10. HTML ESCAPE ───────────────────────────────────────────────────────────
window.escHtml = function(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
};

// ── 11. MODAL HELPERS ─────────────────────────────────────────────────────────
window.openModal = function(id) {
  const el = document.getElementById(id);
  if (el) {
    el.classList.add('open');
    el.querySelector('.auth-input, .form-input')?.focus();
  }
};

window.closeModal = function(id) {
  const el = document.getElementById(id);
  if (el) el.classList.remove('open');
};

document.addEventListener('click', (e) => {
  if (e.target.classList.contains('modal-overlay')) {
    e.target.classList.remove('open');
  }
});

// ── 12. LOAD SUBJECT OPTIONS INTO SELECTS ─────────────────────────────────────
window.loadSubjectOptions = async function(selectIds = []) {
  try {
    const subjects = await api.subjects.list();
    appState.subjects = subjects;

    // Update pending badge
    const pending = subjects.reduce((s, sub) => s + Number(sub.pending_tasks || 0), 0);
    const badge   = document.getElementById('navTaskBadge');
    if (badge) {
      badge.textContent   = pending;
      badge.style.display = pending > 0 ? '' : 'none';
    }

    const noneLabel = window.t('task_sub_none');
    selectIds.forEach(id => {
      const sel = document.getElementById(id);
      if (!sel) return;
      const cur = sel.value;
      const opts = subjects.map(s =>
        `<option value="${s.id}" ${s.id == cur ? 'selected' : ''}>${escHtml(s.name)}</option>`
      ).join('');
      sel.innerHTML = `<option value="">${noneLabel}</option>${opts}`;
    });
  } catch (err) {
    console.error('Failed to load subjects:', err);
  }
};

// ── 13. QUICK ADD TASK MODAL ──────────────────────────────────────────────────
function initQuickAdd() {
  const quickBtn   = document.getElementById('quickAddBtn');
  const closeBtn   = document.getElementById('qaModalClose');
  const cancelBtn  = document.getElementById('qaCancelBtn');
  const form       = document.getElementById('quickAddForm');

  quickBtn?.addEventListener('click',  () => openModal('quickAddModal'));
  closeBtn?.addEventListener('click',  () => closeModal('quickAddModal'));
  cancelBtn?.addEventListener('click', () => closeModal('quickAddModal'));

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn    = document.getElementById('qaSubmitBtn');
    btn.disabled = true;
    btn.textContent = window.t('saving');
    try {
      await api.tasks.create({
        title:      document.getElementById('qaTitle').value.trim(),
        subject_id: document.getElementById('qaSubject').value || null,
        due_date:   document.getElementById('qaDate').value   || null,
        priority:   document.getElementById('qaPriority').value,
        status:     'pending',
      });
      closeModal('quickAddModal');
      form.reset();
      toast.success(window.t('toast_task_added'));
      if (appState.currentView && views[appState.currentView]) {
        views[appState.currentView].render();
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      btn.disabled    = false;
      btn.textContent = window.t('add_task_btn');
    }
  });
}

// ── 14. LANGUAGE SWITCHER INIT ────────────────────────────────────────────────
function initLangSwitcher() {
  document.querySelectorAll('.lang-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const lang = btn.dataset.lang;
      window.applyLang(lang);
      // Re-render current view so dynamic content translates
      if (appState.currentView && views[appState.currentView]) {
        views[appState.currentView].render();
      }
    });
  });
  window.applyLang(window.currentLang);
}

// ── 15. THEME TOGGLE INIT ────────────────────────────────────────────────────
function initThemeToggle() {
  document.querySelectorAll('.theme-toggle-btn').forEach(btn => {
    btn.addEventListener('click', window.toggleTheme);
  });
  window.applyTheme(window.currentTheme);
}

// ── 16. MOBILE SIDEBAR ────────────────────────────────────────────────────────
function initMobileSidebar() {
  const btn     = document.getElementById('mobileMenuBtn');
  const sidebar = document.getElementById('sidebar');
  btn?.addEventListener('click', () => sidebar?.classList.toggle('mobile-open'));
}

// ── 17. BOOTSTRAP (called after successful login) ─────────────────────────────
window.bootstrapApp = async function(userData) {
  appState.user = userData;

  // Show user info in sidebar
  const nameEl   = document.getElementById('sidebarUsername');
  const avatarEl = document.getElementById('sidebarAvatar');
  const emailEl  = document.getElementById('sidebarEmail');

  const displayName = userData.full_name || userData.email || 'Student';
  const initial     = displayName.charAt(0).toUpperCase();

  if (nameEl)   nameEl.textContent   = displayName;
  if (avatarEl) avatarEl.textContent = initial;
  if (emailEl)  emailEl.textContent  = userData.email || '';

  // Apply current theme & lang
  window.applyTheme(window.currentTheme);
  window.applyLang(window.currentLang);

  // Nav link clicks
  document.querySelectorAll('.nav-item[data-view]').forEach(el => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      navigateTo(el.dataset.view);
    });
  });

  // Help / Guide button
  const helpBtn = document.getElementById('helpGuideBtn');
  if (helpBtn) {
    helpBtn.addEventListener('click', () => {
      // Close mobile drawer sidebar if open
      document.getElementById('sidebar')?.classList.remove('mobile-open');
      window.startGuide(false);
    });
  }

  // Load subjects for quick-add
  await window.loadSubjectOptions(['qaSubject']);

  // Route from hash or default
  const hash = window.location.hash.replace('#', '');
  navigateTo(hash && views[hash] ? hash : 'dashboard');

  // Auto-start guide for first-time users (after DOM settles)
  window.maybeAutoStartGuide();
};

// ── 18. APP ENTRY POINT ────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
  // Apply theme immediately
  window.applyTheme(window.currentTheme);

  startClock();
  initMobileSidebar();
  initQuickAdd();
  initLangSwitcher();
  initThemeToggle();

  // Check if already logged in
  try {
    const resp = await fetch('/api/auth/me', { credentials: 'include' });
    const json = await resp.json();

    if (resp.ok && json.success) {
      hideAuthScreen(json.data);
      window.bootstrapApp(json.data);
    } else {
      showAuthScreen();
    }
  } catch {
    showAuthScreen();
  }
});

window.navigateTo = navigateTo;
