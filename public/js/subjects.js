// public/js/subjects.js — Subjects/Courses manager view (i18n)

const SUBJECT_COLORS = [
  '#6366f1','#8b5cf6','#06b6d4','#10b981',
  '#f59e0b','#f43f5e','#fb923c','#84cc16',
  '#e879f9','#38bdf8',
];

let editingSubjectId = null;
let selectedColor    = SUBJECT_COLORS[0];

window.renderSubjects = async function() {
  const container = document.getElementById('viewContainer');
  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">${window.t('subjects_page_title')}</h1>
        <p class="page-subtitle">${window.t('subjects_page_sub')}</p>
      </div>
      <button class="btn btn-primary" id="addSubjectBtn">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
        ${window.t('add_subject_btn')}
      </button>
    </div>

    <div id="subjectsGrid">
      <div class="loading-screen" style="height:200px"><div class="loader-ring"></div><p>${window.t('loading_subjects')}</p></div>
    </div>

    <!-- Add/Edit Subject Modal -->
    <div class="modal-overlay" id="subjectModal">
      <div class="modal">
        <div class="modal-header">
          <h2 class="modal-title" id="subjectModalTitle">${window.t('subj_modal_add')}</h2>
          <button class="modal-close" onclick="closeModal('subjectModal')">✕</button>
        </div>
        <div class="modal-body">
          <form id="subjectForm">
            <div class="form-group">
              <label class="form-label" for="subjectName">${window.t('subj_name_lbl')}</label>
              <input class="form-input" id="subjectName" type="text" placeholder="${window.t('subj_name_ph')}" required />
            </div>
            <div class="form-group">
              <label class="form-label">${window.t('subj_color_lbl')}</label>
              <div class="color-swatches" id="colorSwatches">
                ${SUBJECT_COLORS.map(c => `
                  <div class="color-swatch ${c === SUBJECT_COLORS[0] ? 'selected' : ''}"
                    style="background:${c}" data-color="${c}"
                    title="${c}" role="radio" tabindex="0"
                    aria-label="Color ${c}"></div>
                `).join('')}
              </div>
            </div>
            <div class="form-row">
              <div class="form-group">
                <label class="form-label" for="subjectTeacher">${window.t('subj_teacher_lbl')}</label>
                <input class="form-input" id="subjectTeacher" type="text" placeholder="${window.t('subj_teacher_ph')}" />
              </div>
            </div>
            <div class="form-group">
              <label class="form-label" for="subjectSchedule">${window.t('subj_notes_lbl')}</label>
              <textarea class="form-input" id="subjectSchedule" placeholder="${window.t('subj_notes_ph')}"></textarea>
            </div>
            <div class="modal-actions">
              <button type="button" class="btn btn-ghost" onclick="closeModal('subjectModal')">${window.t('cancel_btn')}</button>
              <button type="submit" class="btn btn-primary" id="subjectSubmitBtn">${window.t('add_subject_btn')}</button>
            </div>
          </form>
        </div>
      </div>
    </div>
  `;

  document.getElementById('addSubjectBtn').addEventListener('click', () => openSubjectModal());
  document.getElementById('subjectForm').addEventListener('submit', handleSubjectSubmit);
  initColorSwatches();
  await loadSubjects();
};

function initColorSwatches() {
  document.getElementById('colorSwatches').addEventListener('click', (e) => {
    const swatch = e.target.closest('.color-swatch');
    if (!swatch) return;
    document.querySelectorAll('.color-swatch').forEach(s => s.classList.remove('selected'));
    swatch.classList.add('selected');
    selectedColor = swatch.dataset.color;
  });
}

async function loadSubjects() {
  const grid = document.getElementById('subjectsGrid');
  try {
    const subjects = await api.subjects.list();
    appState.subjects = subjects;
    renderSubjectsGrid(subjects);
  } catch (err) {
    grid.innerHTML = `<p class="text-muted text-sm">${window.t('err_load_subjects')}: ${err.message}</p>`;
  }
}

function renderSubjectsGrid(subjects) {
  const grid = document.getElementById('subjectsGrid');
  if (!subjects.length) {
    grid.innerHTML = `
      <div class="empty-state">
        <span class="empty-state-icon">📚</span>
        <h3>${window.t('no_subjects')}</h3>
        <p>${window.t('no_subjects_hint')}</p>
        <button class="btn btn-primary" onclick="openSubjectModal()">${window.t('add_subject_btn')}</button>
      </div>`;
    return;
  }

  grid.innerHTML = `
    <div class="subjects-grid">
      ${subjects.map(s => subjectCard(s)).join('')}
    </div>`;

  grid.querySelectorAll('.edit-subject-btn').forEach(btn => {
    btn.addEventListener('click', () => openSubjectModal(btn.dataset.id));
  });
  grid.querySelectorAll('.delete-subject-btn').forEach(btn => {
    btn.addEventListener('click', () => deleteSubject(btn.dataset.id));
  });
  grid.querySelectorAll('.view-tasks-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      window.taskFiltersOverride = btn.dataset.id;
      navigateTo('tasks');
    });
  });
}

function subjectCard(s) {
  const total     = Number(s.total_tasks)     || 0;
  const completed = Number(s.completed_tasks) || 0;
  const pending   = Number(s.pending_tasks)   || 0;
  const pct       = total ? Math.round((completed / total) * 100) : 0;

  return `
  <div class="subject-card" id="subject-${s.id}">
    <div class="subject-card-top" style="background:${s.color}"></div>
    <div class="subject-card-body">
      <div class="subject-name" style="color:${s.color}">${escHtml(s.name)}</div>
      ${s.teacher ? `<div class="subject-teacher">👤 ${escHtml(s.teacher)}</div>` : `<div class="subject-teacher text-muted">${window.t('no_teacher')}</div>`}
      ${s.schedule_notes ? `<div class="text-sm text-muted" style="margin-bottom:12px">🗓 ${escHtml(s.schedule_notes)}</div>` : ''}

      <div class="subject-stats">
        <div class="subject-stat-pill">📋 ${total} ${window.t('tasks_word')}</div>
        <div class="subject-stat-pill" style="color:var(--emerald)">✅ ${completed} ${window.t('done_word')}</div>
        ${pending > 0 ? `<div class="subject-stat-pill" style="color:var(--amber)">⏳ ${pending} ${window.t('left_word')}</div>` : ''}
      </div>

      ${total > 0 ? `
        <div class="progress-bar mb-4" style="margin-bottom:16px">
          <div class="progress-fill" style="width:${pct}%;background:linear-gradient(90deg,${s.color},${s.color}aa)"></div>
        </div>
      ` : ''}

      <div class="subject-actions">
        <button class="btn btn-sm btn-ghost view-tasks-btn" data-id="${s.id}">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11"/></svg>
          ${window.t('nav_tasks')}
        </button>
        <button class="btn btn-sm btn-secondary edit-subject-btn" data-id="${s.id}">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
          ${window.t('edit_btn')}
        </button>
        <button class="btn btn-sm btn-danger delete-subject-btn" data-id="${s.id}">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/></svg>
        </button>
      </div>
    </div>
  </div>`;
}

async function openSubjectModal(id = null) {
  editingSubjectId = id;
  document.getElementById('subjectModalTitle').textContent = id ? window.t('subj_modal_edit') : window.t('subj_modal_add');
  document.getElementById('subjectSubmitBtn').textContent  = id ? window.t('save_changes_btn') : window.t('add_subject_btn');
  document.getElementById('subjectForm').reset();

  selectedColor = SUBJECT_COLORS[0];
  document.querySelectorAll('.color-swatch').forEach((s, i) => {
    s.classList.toggle('selected', i === 0);
  });

  if (id) {
    try {
      const sub = await api.subjects.get(id);
      document.getElementById('subjectName').value     = sub.name || '';
      document.getElementById('subjectTeacher').value  = sub.teacher || '';
      document.getElementById('subjectSchedule').value = sub.schedule_notes || '';
      selectedColor = sub.color || SUBJECT_COLORS[0];
      document.querySelectorAll('.color-swatch').forEach(s => {
        s.classList.toggle('selected', s.dataset.color === selectedColor);
      });
    } catch (err) {
      toast.error(window.t('err_load_subject') + ': ' + err.message);
      return;
    }
  }
  openModal('subjectModal');
}

async function handleSubjectSubmit(e) {
  e.preventDefault();
  const btn = document.getElementById('subjectSubmitBtn');
  btn.disabled = true; btn.textContent = window.t('saving');

  const data = {
    name:           document.getElementById('subjectName').value.trim(),
    color:          selectedColor,
    teacher:        document.getElementById('subjectTeacher').value.trim(),
    schedule_notes: document.getElementById('subjectSchedule').value.trim(),
  };

  try {
    if (editingSubjectId) {
      await api.subjects.update(editingSubjectId, data);
      toast.success(window.t('toast_subj_updated'));
    } else {
      await api.subjects.create(data);
      toast.success(window.t('toast_subj_added'));
    }
    closeModal('subjectModal');
    loadSubjects();
    window.loadSubjectOptions(['qaSubject']);
  } catch (err) {
    toast.error(window.t('err_save_subject') + ': ' + err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = editingSubjectId ? window.t('save_changes_btn') : window.t('add_subject_btn');
  }
}

async function deleteSubject(id) {
  if (!confirm(window.t('confirm_delete_subject'))) return;
  try {
    await api.subjects.delete(id);
    toast.success(window.t('toast_subj_deleted'));
    loadSubjects();
  } catch (err) {
    toast.error(window.t('err_delete_subject') + ': ' + err.message);
  }
}

window.openSubjectModal = openSubjectModal;
