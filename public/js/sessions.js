// public/js/sessions.js — Study Session Timer view

let timerInterval  = null;
let timerRunning   = false;
let timerSeconds   = 0;
let sessionStartTime = null;

window.renderSessions = async function() {
  const container = document.getElementById('viewContainer');
  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">Study Timer</h1>
        <p class="page-subtitle">Track your study sessions and analyse your weekly progress.</p>
      </div>
    </div>

    <div style="display:grid;grid-template-columns:1fr 360px;gap:24px;align-items:start">
      <!-- Timer Card -->
      <div>
        <div class="timer-card" id="timerCard">
          <div class="timer-display" id="timerDisplay">00:00:00</div>

          <div class="form-group" style="max-width:280px;margin:0 auto 24px">
            <label class="form-label" for="timerSubject" style="text-align:center;display:block">Study Subject</label>
            <select class="form-input" id="timerSubject">
              <option value="">— General Study —</option>
            </select>
          </div>

          <div class="timer-controls" id="timerControls">
            <button class="timer-btn timer-btn-start" id="timerStartBtn" title="Start timer" aria-label="Start">
              ▶
            </button>
          </div>

          <div id="timerStatus" style="margin-top:20px;font-size:13px;color:var(--text-muted);min-height:20px"></div>
        </div>

        <!-- Weekly Chart -->
        <div class="card mt-6">
          <div class="card-header">
            <span class="card-title">📈 Study This Week</span>
            <span id="weekTotal" style="font-size:13px;color:var(--accent-light);font-weight:600"></span>
          </div>
          <div class="card-body">
            <div class="week-chart" id="weekChart">
              <div class="loading-screen" style="height:100%;width:100%"><div class="loader-ring" style="width:24px;height:24px"></div></div>
            </div>
            <div style="display:flex;justify-content:space-between;margin-top:8px;padding:0 4px" id="weekLabels"></div>
          </div>
        </div>
      </div>

      <!-- Sessions Log -->
      <div>
        <div class="card">
          <div class="card-header">
            <span class="card-title">📋 Session Log</span>
          </div>
          <div class="card-body" style="padding:12px 16px">
            <div id="sessionsList">
              <div class="loading-screen" style="height:120px"><div class="loader-ring" style="width:24px;height:24px"></div></div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Log Session Modal (manual entry) -->
    <div class="modal-overlay" id="logSessionModal">
      <div class="modal">
        <div class="modal-header">
          <h2 class="modal-title">Log Study Session</h2>
          <button class="modal-close" onclick="closeModal('logSessionModal')">✕</button>
        </div>
        <div class="modal-body">
          <form id="logSessionForm">
            <div class="form-group">
              <label class="form-label" for="logSubject">Subject</label>
              <select class="form-input" id="logSubject">
                <option value="">— General Study —</option>
              </select>
            </div>
            <div class="form-row">
              <div class="form-group">
                <label class="form-label" for="logDuration">Duration (minutes) *</label>
                <input class="form-input" id="logDuration" type="number" min="1" max="480" placeholder="e.g. 60" required />
              </div>
              <div class="form-group">
                <label class="form-label" for="logDate">Date</label>
                <input class="form-input" id="logDate" type="date" />
              </div>
            </div>
            <div class="form-group">
              <label class="form-label" for="logNotes">Notes</label>
              <textarea class="form-input" id="logNotes" placeholder="What did you study?"></textarea>
            </div>
            <div class="modal-actions">
              <button type="button" class="btn btn-ghost" onclick="closeModal('logSessionModal')">Cancel</button>
              <button type="submit" class="btn btn-primary">Log Session</button>
            </div>
          </form>
        </div>
      </div>
    </div>
  `;

  // Set today's date for manual log
  document.getElementById('logDate').value = new Date().toISOString().split('T')[0];

  await window.loadSubjectOptions(['timerSubject', 'logSubject']);

  // Timer controls
  document.getElementById('timerStartBtn').addEventListener('click', toggleTimer);

  // Manual log form
  document.getElementById('logSessionForm').addEventListener('submit', handleManualLog);

  // Load data
  await Promise.all([loadSessions(), loadWeeklyChart()]);
};

// ── Timer Logic ───────────────────────────────────────────────
function toggleTimer() {
  if (timerRunning) {
    stopTimer();
  } else {
    startTimer();
  }
}

function startTimer() {
  timerRunning     = true;
  sessionStartTime = new Date();
  timerSeconds     = 0;

  document.getElementById('timerCard').classList.add('timer-running');
  document.getElementById('timerControls').innerHTML = `
    <button class="timer-btn" style="width:56px;height:56px;border-radius:50%;background:rgba(99,102,241,0.1);border:2px solid var(--accent);color:var(--accent-light);font-size:20px;cursor:pointer" onclick="pauseResume()" id="timerPauseBtn" title="Pause">⏸</button>
    <button class="timer-btn timer-btn-stop" onclick="stopTimer()" title="Stop & Save">⏹</button>
  `;

  document.getElementById('timerStatus').textContent = '● Recording…';

  timerInterval = setInterval(() => {
    if (timerRunning) {
      timerSeconds++;
      updateTimerDisplay();
    }
  }, 1000);
}

function pauseResume() {
  timerRunning = !timerRunning;
  const btn = document.getElementById('timerPauseBtn');
  if (btn) {
    btn.textContent = timerRunning ? '⏸' : '▶';
    document.getElementById('timerStatus').textContent = timerRunning ? '● Recording…' : '⏸ Paused';
  }
}

async function stopTimer() {
  clearInterval(timerInterval);
  timerRunning = false;
  document.getElementById('timerCard').classList.remove('timer-running');

  const duration = Math.round(timerSeconds / 60);

  // Reset UI
  document.getElementById('timerControls').innerHTML = `
    <button class="timer-btn timer-btn-start" id="timerStartBtn" title="Start timer">▶</button>
  `;
  document.getElementById('timerStartBtn').addEventListener('click', toggleTimer);
  document.getElementById('timerStatus').textContent = '';

  if (duration < 1) {
    toast.info('Session too short to save (< 1 minute).');
    timerSeconds = 0;
    updateTimerDisplay();
    return;
  }

  // Save session
  try {
    const subjectId = document.getElementById('timerSubject').value || null;
    const endTime   = new Date();
    await api.sessions.create({
      subject_id:       subjectId,
      start_time:       sessionStartTime.toISOString().slice(0,19).replace('T',' '),
      end_time:         endTime.toISOString().slice(0,19).replace('T',' '),
      duration_minutes: duration,
      notes:            '',
    });
    toast.success(`🎉 Great work! ${duration} minute session logged!`);
    await loadSessions();
    await loadWeeklyChart();
  } catch (err) {
    toast.error('Failed to save session: ' + err.message);
  }

  timerSeconds = 0;
  updateTimerDisplay();
}

function updateTimerDisplay() {
  const h = String(Math.floor(timerSeconds / 3600)).padStart(2,'0');
  const m = String(Math.floor((timerSeconds % 3600) / 60)).padStart(2,'0');
  const s = String(timerSeconds % 60).padStart(2,'0');
  document.getElementById('timerDisplay').textContent = `${h}:${m}:${s}`;
}

// ── Manual Log ────────────────────────────────────────────────
async function handleManualLog(e) {
  e.preventDefault();
  const duration = parseInt(document.getElementById('logDuration').value);
  const dateVal  = document.getElementById('logDate').value;
  const startDt  = dateVal ? new Date(dateVal) : new Date();

  try {
    await api.sessions.create({
      subject_id:       document.getElementById('logSubject').value || null,
      start_time:       startDt.toISOString().slice(0,19).replace('T',' '),
      duration_minutes: duration,
      notes:            document.getElementById('logNotes').value.trim(),
    });
    toast.success(`Session logged: ${duration} minutes!`);
    closeModal('logSessionModal');
    document.getElementById('logSessionForm').reset();
    document.getElementById('logDate').value = new Date().toISOString().split('T')[0];
    await loadSessions();
    await loadWeeklyChart();
  } catch (err) {
    toast.error('Failed to log session: ' + err.message);
  }
}

// ── Sessions List ─────────────────────────────────────────────
async function loadSessions() {
  const el = document.getElementById('sessionsList');
  try {
    const sessions = await api.sessions.list();
    if (!sessions.length) {
      el.innerHTML = `
        <div class="empty-state" style="padding:20px 0">
          <span class="empty-state-icon">⏱</span>
          <p class="text-sm text-muted">No sessions yet. Start the timer!</p>
          <button class="btn btn-sm btn-ghost mt-4" onclick="openModal('logSessionModal')">Log Manually</button>
        </div>`;
      return;
    }
    el.innerHTML = `
      <div class="sessions-log">
        ${sessions.slice(0,20).map(sessionItem).join('')}
      </div>
      <button class="btn btn-sm btn-ghost w-full mt-4" onclick="openModal('logSessionModal')">+ Log Session Manually</button>
    `;

    el.querySelectorAll('.del-session-btn').forEach(btn => {
      btn.addEventListener('click', () => deleteSession(btn.dataset.id));
    });
  } catch (err) {
    el.innerHTML = `<p class="text-muted text-sm">Failed to load: ${err.message}</p>`;
  }
}

function sessionItem(s) {
  const dur = s.duration_minutes;
  const mins = dur % 60;
  const hrs  = Math.floor(dur / 60);
  const durLabel = hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;
  const date = s.start_time ? new Date(s.start_time).toLocaleDateString('en-US',{ month:'short', day:'numeric' }) : '';

  return `
  <div class="session-item">
    <div class="session-dot" style="background:${s.subject_color || '#6366f1'}"></div>
    <div class="session-info">
      <div class="session-subject">${escHtml(s.subject_name || 'General Study')}</div>
      <div class="session-time">${date}${s.notes ? ' · ' + escHtml(s.notes.slice(0,40)) : ''}</div>
    </div>
    <div class="session-duration">${durLabel}</div>
    <button class="icon-btn danger del-session-btn" data-id="${s.id}" title="Delete session">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/></svg>
    </button>
  </div>`;
}

async function deleteSession(id) {
  try {
    await api.sessions.delete(id);
    toast.success('Session deleted.');
    loadSessions();
    loadWeeklyChart();
  } catch (err) {
    toast.error('Failed: ' + err.message);
  }
}

// ── Weekly Chart ──────────────────────────────────────────────
async function loadWeeklyChart() {
  const chartEl  = document.getElementById('weekChart');
  const labelsEl = document.getElementById('weekLabels');
  const totalEl  = document.getElementById('weekTotal');
  if (!chartEl) return;

  try {
    const weekly = await api.sessions.weekly();

    const days = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
    const today = new Date().getDay(); // 1=Sun, 2=Mon…

    // Build 7-day data (today back 6 days)
    const dayData = days.map((name, idx) => {
      const row = weekly.find(r => Number(r.day_num) - 1 === idx);
      return { name, minutes: row ? Number(row.total_minutes) : 0 };
    });

    const maxMins = Math.max(...dayData.map(d => d.minutes), 1);
    const total   = dayData.reduce((s, d) => s + d.minutes, 0);
    const totalH  = Math.round((total / 60) * 10) / 10;

    if (totalEl) totalEl.textContent = `${totalH}h total`;

    chartEl.innerHTML = dayData.map(d => {
      const pct = Math.round((d.minutes / maxMins) * 100);
      const h   = Math.round((d.minutes / 60) * 10) / 10;
      return `
        <div class="week-bar-wrap">
          <div class="week-bar" style="height:${Math.max(pct,2)}%" title="${h}h"></div>
          <div class="week-bar-label">${d.name}</div>
        </div>`;
    }).join('');

    if (labelsEl) {
      labelsEl.innerHTML = `<span class="text-sm text-muted">0h</span><span class="text-sm text-muted">${Math.round(maxMins / 60)}h max</span>`;
    }
  } catch {
    if (chartEl) chartEl.innerHTML = `<p class="text-muted text-sm" style="width:100%;text-align:center">No data yet</p>`;
  }
}
