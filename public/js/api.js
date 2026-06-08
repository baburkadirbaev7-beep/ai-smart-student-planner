// public/js/api.js — Centralised fetch wrapper for the backend API

const API_BASE = '/api';

const api = {
  // ── Generic request ───────────────────────────────────────
  async request(method, path, data = null) {
    const opts = {
      method,
      headers:     { 'Content-Type': 'application/json' },
      credentials: 'include',   // send session cookie
    };
    if (data) opts.body = JSON.stringify(data);

    const response = await fetch(`${API_BASE}${path}`, opts);

    // Session expired — redirect to login
    if (response.status === 401) {
      if (window.showAuthScreen) window.showAuthScreen();
      throw new Error('Session expired. Please log in again.');
    }

    const json = await response.json();
    if (!response.ok || !json.success) {
      throw new Error(json.message || `Request failed: ${response.status}`);
    }
    return json.data;
  },

  get:    (path)       => api.request('GET',    path),
  post:   (path, data) => api.request('POST',   path, data),
  put:    (path, data) => api.request('PUT',    path, data),
  delete: (path)       => api.request('DELETE', path),

  // ── Auth ───────────────────────────────────────────────────
  auth: {
    me:       ()     => api.get('/auth/me'),
    login:    (data) => api.post('/auth/login',    data),
    register: (data) => api.post('/auth/register', data),
    logout:   ()     => api.post('/auth/logout',   {}),
  },

  // ── Subjects ───────────────────────────────────────────────
  subjects: {
    list:   ()         => api.get('/subjects'),
    get:    (id)       => api.get(`/subjects/${id}`),
    create: (data)     => api.post('/subjects', data),
    update: (id, data) => api.put(`/subjects/${id}`, data),
    delete: (id)       => api.delete(`/subjects/${id}`),
  },

  // ── Tasks ─────────────────────────────────────────────────
  tasks: {
    list: (params = {}) => {
      const qs = new URLSearchParams(params).toString();
      return api.get(`/tasks${qs ? '?' + qs : ''}`);
    },
    stats:  ()            => api.get('/tasks/stats'),
    get:    (id)          => api.get(`/tasks/${id}`),
    create: (data)        => api.post('/tasks', data),
    update: (id, data)    => api.put(`/tasks/${id}`, data),
    delete: (id)          => api.delete(`/tasks/${id}`),
  },

  // ── Study Sessions ─────────────────────────────────────────
  sessions: {
    list:   () => api.get('/sessions'),
    weekly: () => api.get('/sessions/weekly'),
    create: (data) => api.post('/sessions', data),
    delete: (id)   => api.delete(`/sessions/${id}`),
  },

  // ── AI ────────────────────────────────────────────────────
  ai: {
    chat:      (data) => api.post('/ai/chat', data),
    studyTip:  (data) => api.post('/ai/study-tip',  data || {}),
    studyPlan: (data) => api.post('/ai/study-plan', data),
  },
};

// Make available globally
window.api = api;
