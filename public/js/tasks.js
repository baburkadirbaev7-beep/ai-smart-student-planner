// public/js/tasks.js — Full task manager view (i18n)

let taskFilters = { status: '', priority: '', subject_id: '' };
let editingTaskId = null;

window.renderTasks = async function() {
  const container = document.getElementById('viewContainer');
  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">${window.t('tasks_title')}</h1>
        <p class="page-subtitle">${window.t('tasks_sub')}</p>
      </div>
      <button class="btn btn-primary" id="addTaskBtn">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
        ${window.t('add_task_btn')}
      </button>
    </div>

    <!-- Toolbar -->
    <div class="tasks-toolbar">
      <div class="filter-bar">
        <select class="form-input" id="filterStatus" style="width:auto;min-width:140px" title="Filter by status">
          <option value="">${window.t('filter_all_status')}</option>
          <option value="pending">${window.t('status_pending')}</option>
          <option value="in_progress">${window.t('status_progress')}</option>
          <option value="completed">${window.t('status_done')}</option>
        </select>
        <select class="form-input" id="filterPriority" style="width:auto;min-width:140px" title="Filter by priority">
          <option value="">${window.t('filter_all_priority')}</option>
          <option value="high">${window.t('pri_high')}</option>
          <option value="medium">${window.t('pri_medium')}</option>
          <option value="low">${window.t('pri_low')}</option>
        </select>
        <select class="form-input" id="filterSubject" style="width:auto;min-width:150px" title="Filter by subject">
          <option value="">${window.t('filter_all_subjects')}</option>
        </select>
      </div>
      <div style="font-size:13px;color:var(--text-muted)" id="taskCount"></div>
    </div>

    <!-- Task List -->
    <div id="taskList">
      <div class="loading-screen" style="height:200px"><div class="loader-ring"></div><p>${window.t('loading_tasks')}</p></div>
    </div>

    <!-- Add/Edit Task Modal -->
    <div class="modal-overlay" id="taskModal">
      <div class="modal">
        <div class="modal-header">
          <h2 class="modal-title" id="taskModalTitle">${window.t('task_modal_add')}</h2>
          <button class="modal-close" onclick="closeModal('taskModal')">✕</button>
        </div>
        <div class="modal-body">
          <form id="taskForm">
            <div class="form-group">
              <label class="form-label" for="taskTitle">${window.t('task_title_lbl')}</label>
              <input class="form-input" id="taskTitle" type="text" placeholder="${window.t('task_title_ph')}" required />
            </div>
            <div class="form-group">
              <label class="form-label" for="taskDesc">${window.t('task_desc_lbl')}</label>
              <textarea class="form-input" id="taskDesc" placeholder="${window.t('task_desc_ph')}"></textarea>
            </div>
            <div class="form-row">
              <div class="form-group">
                <label class="form-label" for="taskSubject">${window.t('task_sub_lbl')}</label>
                <select class="form-input" id="taskSubject">
                  <option value="">${window.t('task_sub_none')}</option>
                </select>
              </div>
              <div class="form-group">
                <label class="form-label" for="taskDueDate">${window.t('task_date_lbl')}</label>
                <input class="form-input" id="taskDueDate" type="date" />
              </div>
            </div>
            <div class="form-row">
              <div class="form-group">
                <label class="form-label" for="taskPriority">${window.t('task_pri_lbl')}</label>
                <select class="form-input" id="taskPriority">
                  <option value="low">${window.t('pri_low')}</option>
                  <option value="medium" selected>${window.t('pri_medium')}</option>
                  <option value="high">${window.t('pri_high')}</option>
                </select>
              </div>
              <div class="form-group">
                <label class="form-label" for="taskStatus">${window.t('task_status_lbl')}</label>
                <select class="form-input" id="taskStatus">
                  <option value="pending">${window.t('status_pending')}</option>
                  <option value="in_progress">${window.t('status_progress')}</option>
                  <option value="completed">${window.t('status_done')}</option>
                </select>
              </div>
            </div>
            <div class="modal-actions">
              <button type="button" class="btn btn-ghost" onclick="closeModal('taskModal')">${window.t('cancel_btn')}</button>
              <button type="submit" class="btn btn-primary" id="taskSubmitBtn">${window.t('add_task_btn')}</button>
            </div>
          </form>
        </div>
      </div>
    </div>
  `;

  await window.loadSubjectOptions(['filterSubject', 'taskSubject', 'qaSubject']);

  document.getElementById('filterStatus').value   = taskFilters.status;
  document.getElementById('filterPriority').value = taskFilters.priority;
  document.getElementById('filterSubject').value  = taskFilters.subject_id;

  ['filterStatus','filterPriority','filterSubject'].forEach(id => {
    document.getElementById(id).addEventListener('change', () => {
      taskFilters.status     = document.getElementById('filterStatus').value;
      taskFilters.priority   = document.getElementById('filterPriority').value;
      taskFilters.subject_id = document.getElementById('filterSubject').value;
      loadTasks();
    });
  });

  document.getElementById('addTaskBtn').addEventListener('click', () => openTaskModal());
  document.getElementById('taskForm').addEventListener('submit', handleTaskSubmit);

  await loadTasks();
};

async function loadTasks() {
  const el = document.getElementById('taskList');
  el.innerHTML = `<div class="loading-screen" style="height:200px"><div class="loader-ring"></div><p>${window.t('loading_tasks')}</p></div>`;
  try {
    const params = {};
    if (taskFilters.status)     params.status     = taskFilters.status;
    if (taskFilters.priority)   params.priority   = taskFilters.priority;
    if (taskFilters.subject_id) params.subject_id = taskFilters.subject_id;

    const tasks = await api.tasks.list(params);
    const count = tasks.length;
    document.getElementById('taskCount').textContent = `${count} ${count !== 1 ? window.t('tasks_word') : window.t('task_word')}`;
    renderTaskList(tasks);
  } catch (err) {
    el.innerHTML = `<p class="text-muted text-sm">${window.t('err_load_tasks')}: ${err.message}</p>`;
  }
}

function renderTaskList(tasks) {
  const el = document.getElementById('taskList');
  if (!tasks.length) {
    el.innerHTML = `
      <div class="empty-state">
        <span class="empty-state-icon">📭</span>
        <h3>${window.t('no_tasks')}</h3>
        <p>${window.t('no_tasks_hint')}</p>
        <button class="btn btn-primary" onclick="openTaskModal()">${window.t('add_first_task')}</button>
      </div>`;
    return;
  }

  el.innerHTML = `<div class="task-list">${tasks.map(taskCard).join('')}</div>`;

  el.querySelectorAll('.task-checkbox').forEach(cb => {
    cb.addEventListener('click', () => toggleTaskStatus(cb.dataset.id, cb.dataset.status));
  });
  el.querySelectorAll('.task-edit-btn').forEach(btn => {
    btn.addEventListener('click', () => openTaskModal(btn.dataset.id));
  });
  el.querySelectorAll('.task-delete-btn').forEach(btn => {
    btn.addEventListener('click', () => deleteTask(btn.dataset.id));
  });
}

function priorityLabel(p) {
  const map = { low: window.t('pri_low'), medium: window.t('pri_medium'), high: window.t('pri_high') };
  return map[p] || p;
}

function statusLabel(s) {
  const map = { pending: window.t('status_pending'), in_progress: window.t('status_progress'), completed: window.t('status_done') };
  return map[s] || s;
}

function taskCard(t) {
  const overdue = window.isOverdue(t.due_date, t.status);
  return `
  <div class="task-card ${t.status === 'completed' ? 'completed' : ''} priority-${t.priority}" id="task-${t.id}">
    <div class="task-priority-bar"></div>
    <button class="task-checkbox" data-id="${t.id}" data-status="${t.status}" title="Toggle status" aria-label="Toggle">
      ${t.status === 'completed' ? '✓' : ''}
    </button>
    <div class="task-body">
      <div class="task-title">${escHtml(t.title)}</div>
      ${t.description ? `<div class="text-muted text-sm" style="margin-top:2px">${escHtml(t.description)}</div>` : ''}
      <div class="task-meta">
        ${t.subject_name ? `<span class="task-tag tag-subject" style="background:${t.subject_color}22;color:${t.subject_color};border-color:${t.subject_color}44">📚 ${escHtml(t.subject_name)}</span>` : ''}
        <span class="task-tag tag-${t.priority}">${priorityLabel(t.priority)}</span>
        <span class="task-tag tag-${t.status}">${statusLabel(t.status)}</span>
        ${t.due_date ? `<span class="task-due ${overdue ? 'overdue' : ''}">${overdue ? '🚨 ' : '📅 '}${window.daysUntilLabel(t.due_date)} (${window.formatDate(t.due_date)})</span>` : ''}
      </div>
    </div>
    <div class="task-actions">
      <button class="icon-btn task-edit-btn" data-id="${t.id}" title="${window.t('edit_btn')}" aria-label="${window.t('edit_btn')}">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
      </button>
      <button class="icon-btn danger task-delete-btn" data-id="${t.id}" title="${window.t('delete_btn')}" aria-label="${window.t('delete_btn')}">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4h6v2"/></svg>
      </button>
    </div>
  </div>`;
}

async function toggleTaskStatus(id, currentStatus) {
  const newStatus = currentStatus === 'completed' ? 'pending' : 'completed';
  try {
    const task = await api.tasks.get(id);
    await api.tasks.update(id, { ...task, status: newStatus });
    toast.success(newStatus === 'completed' ? window.t('toast_task_done') : window.t('toast_task_pending'));
    loadTasks();
  } catch (err) {
    toast.error(window.t('err_update_task') + ': ' + err.message);
  }
}

async function openTaskModal(id = null) {
  editingTaskId = id;
  document.getElementById('taskModalTitle').textContent = id ? window.t('task_modal_edit') : window.t('task_modal_add');
  document.getElementById('taskSubmitBtn').textContent  = id ? window.t('save_changes_btn') : window.t('add_task_btn');
  document.getElementById('taskForm').reset();

  await window.loadSubjectOptions(['taskSubject']);

  if (id) {
    try {
      const task = await api.tasks.get(id);
      document.getElementById('taskTitle').value    = task.title || '';
      document.getElementById('taskDesc').value     = task.description || '';
      document.getElementById('taskSubject').value  = task.subject_id || '';
      document.getElementById('taskDueDate').value  = task.due_date ? task.due_date.split('T')[0] : '';
      document.getElementById('taskPriority').value = task.priority || 'medium';
      document.getElementById('taskStatus').value   = task.status || 'pending';
    } catch (err) {
      toast.error(window.t('err_load_task') + ': ' + err.message);
      return;
    }
  }
  openModal('taskModal');
}

async function handleTaskSubmit(e) {
  e.preventDefault();
  const btn = document.getElementById('taskSubmitBtn');
  btn.disabled = true; btn.textContent = window.t('saving');

  const data = {
    title:       document.getElementById('taskTitle').value.trim(),
    description: document.getElementById('taskDesc').value.trim(),
    subject_id:  document.getElementById('taskSubject').value || null,
    due_date:    document.getElementById('taskDueDate').value || null,
    priority:    document.getElementById('taskPriority').value,
    status:      document.getElementById('taskStatus').value,
  };

  try {
    if (editingTaskId) {
      await api.tasks.update(editingTaskId, data);
      toast.success(window.t('toast_task_updated'));
    } else {
      await api.tasks.create(data);
      toast.success(window.t('toast_task_added'));
    }
    closeModal('taskModal');
    loadTasks();
  } catch (err) {
    toast.error(window.t('err_save_task') + ': ' + err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = editingTaskId ? window.t('save_changes_btn') : window.t('add_task_btn');
  }
}

async function deleteTask(id) {
  if (!confirm(window.t('confirm_delete'))) return;
  try {
    await api.tasks.delete(id);
    toast.success(window.t('toast_task_deleted'));
    loadTasks();
  } catch (err) {
    toast.error(window.t('err_delete_task') + ': ' + err.message);
  }
}

window.openTaskModal = openTaskModal;
