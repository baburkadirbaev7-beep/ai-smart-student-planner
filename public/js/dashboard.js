// public/js/dashboard.js — Dashboard view renderer (with i18n)

window.renderDashboard = async function() {
  const container = document.getElementById('viewContainer');
  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">${window.t('dashboard_title')}</h1>
        <p class="page-subtitle">${window.t('dashboard_sub')}</p>
      </div>
    </div>

    <!-- Stats cards -->
    <div class="stats-grid" id="statsGrid">
      ${[1,2,3,4].map(() => `<div class="stat-card"><div class="loader-ring" style="width:24px;height:24px;margin:auto"></div></div>`).join('')}
    </div>

    <!-- Study Tip -->
    <div class="study-tip-card mb-6" id="studyTipCard">
      <div class="study-tip-label">${window.t('ai_tip_label')}</div>
      <div class="study-tip-text study-tip-loading">${window.t('ai_tip_loading')}</div>
    </div>

    <!-- Main grid -->
    <div class="dashboard-grid">
      <div class="dashboard-col">
        <!-- Upcoming Deadlines -->
        <div class="card">
          <div class="card-header">
            <span class="card-title">${window.t('upcoming_title')}</span>
            <button class="btn btn-sm btn-ghost" onclick="navigateTo('tasks')">${window.t('view_all')}</button>
          </div>
          <div class="card-body">
            <div id="upcomingList"><div class="loader-ring" style="margin:auto"></div></div>
          </div>
        </div>

        <!-- Progress overview -->
        <div class="card">
          <div class="card-header">
            <span class="card-title">${window.t('progress_title')}</span>
          </div>
          <div class="card-body" id="progressSection">
            <div class="loader-ring" style="margin:auto"></div>
          </div>
        </div>
      </div>

      <div class="dashboard-col">
        <!-- Week Study Hours -->
        <div class="card">
          <div class="card-header">
            <span class="card-title">${window.t('week_study_title')}</span>
          </div>
          <div class="card-body">
            <div id="weekStudyHours" style="font-size:40px;font-weight:800;text-align:center;padding:12px 0;background:linear-gradient(135deg,#6366f1,#8b5cf6);-webkit-background-clip:text;-webkit-text-fill-color:transparent">—</div>
            <p class="text-muted text-sm" style="text-align:center">${window.t('week_study_sub')}</p>
          </div>
        </div>

        <!-- Subjects quick view -->
        <div class="card">
          <div class="card-header">
            <span class="card-title">${window.t('subjects_title')}</span>
            <button class="btn btn-sm btn-ghost" onclick="navigateTo('subjects')">${window.t('manage_btn')}</button>
          </div>
          <div class="card-body" id="subjectsQuick">
            <div class="loader-ring" style="margin:auto"></div>
          </div>
        </div>

        <!-- AI Actions -->
        <div class="card">
          <div class="card-header">
            <span class="card-title">${window.t('ai_actions_title')}</span>
          </div>
          <div class="card-body flex-col gap-3">
            <button class="btn btn-secondary w-full" id="genStudyPlanBtn">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11"/></svg>
              ${window.t('gen_plan_btn')}
            </button>
            <button class="btn btn-ghost w-full" onclick="navigateTo('ai-chat')">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/></svg>
              ${window.t('open_chat_btn')}
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Study Plan Modal -->
    <div class="modal-overlay" id="studyPlanModal">
      <div class="modal" style="max-width:640px">
        <div class="modal-header">
          <h2 class="modal-title">${window.t('ai_plan_title')}</h2>
          <button class="modal-close" onclick="closeModal('studyPlanModal')">✕</button>
        </div>
        <div class="modal-body" id="studyPlanBody" style="font-size:14px;line-height:1.8;color:var(--text-secondary);white-space:pre-wrap;max-height:60vh;overflow-y:auto"></div>
      </div>
    </div>
  `;

  try {
    const stats = await api.tasks.stats();
    renderStats(stats);
    renderUpcoming(stats.upcoming);
    renderProgress(stats.counts);
    const h = Math.round((stats.weekStudyMinutes / 60) * 10) / 10;
    document.getElementById('weekStudyHours').textContent = h;
  } catch(err) {
    document.getElementById('statsGrid').innerHTML = `<p class="text-muted text-sm">Failed to load stats: ${err.message}</p>`;
  }

  try {
    const subjects = await api.subjects.list();
    renderSubjectsQuick(subjects);
  } catch {}

  loadStudyTip();
  document.getElementById('genStudyPlanBtn').addEventListener('click', generateStudyPlan);
};

function renderStats(stats) {
  const { counts } = stats;
  document.getElementById('statsGrid').innerHTML = `
    <div class="stat-card">
      <div class="stat-card-icon indigo">📋</div>
      <div class="stat-card-value">${counts.total}</div>
      <div class="stat-card-label">${window.t('stat_total')}</div>
    </div>
    <div class="stat-card">
      <div class="stat-card-icon violet">⏳</div>
      <div class="stat-card-value">${Number(counts.pending) + Number(counts.in_progress)}</div>
      <div class="stat-card-label">${window.t('stat_pending')}</div>
    </div>
    <div class="stat-card">
      <div class="stat-card-icon emerald">✅</div>
      <div class="stat-card-value text-emerald">${counts.completed}</div>
      <div class="stat-card-label">${window.t('stat_completed')}</div>
    </div>
    <div class="stat-card">
      <div class="stat-card-icon rose">🚨</div>
      <div class="stat-card-value text-rose">${counts.overdue}</div>
      <div class="stat-card-label">${window.t('stat_overdue')}</div>
    </div>
  `;
}

function renderUpcoming(tasks) {
  const el = document.getElementById('upcomingList');
  if (!tasks || !tasks.length) {
    el.innerHTML = `<div class="empty-state" style="padding:20px 0"><span class="empty-state-icon">🎉</span><p class="text-sm text-muted">${window.t('no_deadlines')}</p></div>`;
    return;
  }
  const items = tasks.map(t => {
    const d = daysUntil(t.due_date);
    const urgent = d !== null && d <= 1;
    return `
    <div class="deadline-item ${urgent ? 'deadline-urgent' : ''}">
      <div class="deadline-dot" style="background:${t.subject_color || '#6366f1'}"></div>
      <div class="deadline-info">
        <div class="deadline-title">${escHtml(t.title)}</div>
        <div class="deadline-subject">${escHtml(t.subject_name || '—')}</div>
      </div>
      <div class="deadline-date">${daysUntilLabel(t.due_date)}</div>
    </div>`;
  }).join('');
  el.innerHTML = `<div class="deadline-list">${items}</div>`;
}

function renderProgress(counts) {
  const total = Number(counts.total) || 1;
  const done  = Number(counts.completed);
  const pct   = Math.round((done / total) * 100);
  document.getElementById('progressSection').innerHTML = `
    <div style="margin-bottom:12px">
      <div class="flex-between mb-4">
        <span class="text-sm text-muted">${window.t('overall_compl')}</span>
        <span style="font-weight:700;font-size:20px;background:var(--accent-gradient-bright);-webkit-background-clip:text;-webkit-text-fill-color:transparent">${pct}%</span>
      </div>
      <div class="progress-bar">
        <div class="progress-fill" style="width:${pct}%"></div>
      </div>
    </div>
    <div class="flex gap-3" style="flex-wrap:wrap;margin-top:16px">
      <div class="task-tag tag-pending">⏳ ${counts.pending} ${window.t('status_pending')}</div>
      <div class="task-tag tag-in_progress">🔄 ${counts.in_progress} ${window.t('status_progress')}</div>
      <div class="task-tag tag-completed">✅ ${counts.completed} ${window.t('status_done')}</div>
      ${Number(counts.overdue) > 0 ? `<div class="task-tag tag-overdue">🚨 ${counts.overdue} ${window.t('stat_overdue')}</div>` : ''}
    </div>
  `;
}

function renderSubjectsQuick(subjects) {
  const el = document.getElementById('subjectsQuick');
  if (!subjects.length) {
    el.innerHTML = `<p class="text-muted text-sm">${window.t('no_subjects_yet')} <a href="#" onclick="navigateTo('subjects')" style="color:var(--accent-light)">${window.t('add_one')}</a></p>`;
    return;
  }
  el.innerHTML = subjects.map(s => `
    <div class="flex-between" style="padding:8px 0;border-bottom:1px solid var(--border)">
      <div class="flex gap-2" style="align-items:center">
        <div style="width:10px;height:10px;border-radius:50%;background:${s.color};flex-shrink:0"></div>
        <span class="text-sm font-bold">${escHtml(s.name)}</span>
      </div>
      <span class="text-sm text-muted">${s.pending_tasks || 0} ${window.t('pending_tasks')}</span>
    </div>
  `).join('');
}

async function loadStudyTip() {
  const lang       = window.currentLang;
  const cacheKey   = `ai_study_tip_${lang}`;
  const timeKey    = `ai_study_tip_time_${lang}`;
  const cachedTip  = localStorage.getItem(cacheKey);
  const cachedTime = localStorage.getItem(timeKey);
  const cacheDuration = 21600000; // 6 hours
  const textEl = document.querySelector('.study-tip-text');

  if (cachedTip && cachedTime && (Date.now() - Number(cachedTime) < cacheDuration)) {
    if (textEl) { textEl.textContent = cachedTip; textEl.classList.remove('study-tip-loading'); }
    return;
  }

  try {
    const data = await api.ai.studyTip({ lang });
    if (textEl) { textEl.textContent = data.tip; textEl.classList.remove('study-tip-loading'); }
    localStorage.setItem(cacheKey, data.tip);
    localStorage.setItem(timeKey, Date.now().toString());
  } catch {
    const fallbacks = {
      ru: 'Не сдавайся! Разбивай большие задачи на 25-минутные помодоро-сессии для максимальной концентрации.',
      uz: 'Davom eting! Katta vazifalarni maksimal diqqat uchun 25 daqiqalik Pomodoro sessiyalariga bo\'ling.',
      en: 'Keep going! Break big tasks into small 25-minute Pomodoro sessions for maximum focus.'
    };
    const defaultTip = fallbacks[lang] || fallbacks.en;
    if (textEl) { textEl.textContent = defaultTip; textEl.classList.remove('study-tip-loading'); }
    localStorage.setItem(cacheKey, defaultTip);
    localStorage.setItem(timeKey, (Date.now() - cacheDuration + 3600000).toString());
  }
}

async function generateStudyPlan() {
  const btn = document.getElementById('genStudyPlanBtn');
  btn.disabled = true;
  btn.innerHTML = `<div class="loader-ring" style="width:14px;height:14px"></div> ${window.t('ai_tip_loading')}`;

  const body = document.getElementById('studyPlanBody');
  body.textContent = window.t('plan_generating');
  openModal('studyPlanModal');

  try {
    const data = await api.ai.studyPlan({ daysAvailable: 7, lang: window.currentLang });
    body.textContent = data.plan;
  } catch (err) {
    body.textContent = err.message;
  } finally {
    btn.disabled = false;
    btn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11"/></svg> ${window.t('gen_plan_btn')}`;
  }
}

// Shared HTML escape utility
window.escHtml = function(str) {
  if (!str) return '';
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
};
