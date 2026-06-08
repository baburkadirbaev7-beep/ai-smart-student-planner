// routes/tasks.js — CRUD for tasks/assignments (filtered by user_id)
const express = require('express');
const router  = express.Router();
const db      = require('../middleware/db');

// GET /api/tasks — list tasks with optional filters
router.get('/', async (req, res) => {
  try {
    const userId = req.session.userId;
    const { subject_id, status, priority, upcoming } = req.query;
    let sql    = `
      SELECT t.*, s.name AS subject_name, s.color AS subject_color
      FROM tasks t
      LEFT JOIN subjects s ON s.id = t.subject_id
      WHERE t.user_id = ?
    `;
    const params = [userId];

    if (subject_id) { sql += ' AND t.subject_id = ?'; params.push(subject_id); }
    if (status)     { sql += ' AND t.status = ?';     params.push(status); }
    if (priority)   { sql += ' AND t.priority = ?';   params.push(priority); }
    if (upcoming)   { sql += ' AND t.due_date BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 7 DAY)'; }

    sql += ' ORDER BY FIELD(t.priority,"high","medium","low"), t.due_date ASC';

    const [rows] = await db.query(sql, params);
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/tasks/stats — dashboard statistics
router.get('/stats', async (req, res) => {
  try {
    const userId = req.session.userId;

    const [[counts]] = await db.query(`
      SELECT
        COUNT(*)                              AS total,
        SUM(status = 'pending')               AS pending,
        SUM(status = 'in_progress')           AS in_progress,
        SUM(status = 'completed')             AS completed,
        SUM(status != 'completed' AND due_date < CURDATE()) AS overdue
      FROM tasks
      WHERE user_id = ?
    `, [userId]);

    const [upcoming] = await db.query(`
      SELECT t.*, s.name AS subject_name, s.color AS subject_color
      FROM tasks t
      LEFT JOIN subjects s ON s.id = t.subject_id
      WHERE t.user_id = ?
        AND t.status != 'completed'
        AND t.due_date BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 7 DAY)
      ORDER BY t.due_date ASC
      LIMIT 5
    `, [userId]);

    const [[weekStudy]] = await db.query(`
      SELECT COALESCE(SUM(duration_minutes), 0) AS week_minutes
      FROM study_sessions
      WHERE user_id = ?
        AND start_time >= DATE_SUB(NOW(), INTERVAL 7 DAY)
    `, [userId]);

    res.json({
      success: true,
      data: { counts, upcoming, weekStudyMinutes: weekStudy.week_minutes }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/tasks/:id
router.get('/:id', async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT t.*, s.name AS subject_name FROM tasks t LEFT JOIN subjects s ON s.id=t.subject_id WHERE t.id=? AND t.user_id=?',
      [req.params.id, req.session.userId]
    );
    if (!rows.length) return res.status(404).json({ success: false, message: 'Task not found' });
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/tasks — create
router.post('/', async (req, res) => {
  const { subject_id, title, description, due_date, priority, status } = req.body;
  if (!title) return res.status(400).json({ success: false, message: 'Task title is required' });
  try {
    const [result] = await db.query(
      'INSERT INTO tasks (user_id, subject_id, title, description, due_date, priority, status) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [req.session.userId, subject_id || null, title, description || null, due_date || null, priority || 'medium', status || 'pending']
    );
    const [rows] = await db.query(
      'SELECT t.*, s.name AS subject_name, s.color AS subject_color FROM tasks t LEFT JOIN subjects s ON s.id=t.subject_id WHERE t.id=?',
      [result.insertId]
    );
    res.status(201).json({ success: true, data: rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// PUT /api/tasks/:id — update
router.put('/:id', async (req, res) => {
  const { subject_id, title, description, due_date, priority, status } = req.body;
  try {
    const [result] = await db.query(
      'UPDATE tasks SET subject_id=?, title=?, description=?, due_date=?, priority=?, status=? WHERE id=? AND user_id=?',
      [subject_id || null, title, description || null, due_date || null, priority || 'medium', status || 'pending', req.params.id, req.session.userId]
    );
    if (!result.affectedRows) return res.status(404).json({ success: false, message: 'Task not found' });
    const [rows] = await db.query(
      'SELECT t.*, s.name AS subject_name, s.color AS subject_color FROM tasks t LEFT JOIN subjects s ON s.id=t.subject_id WHERE t.id=?',
      [req.params.id]
    );
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// DELETE /api/tasks/:id
router.delete('/:id', async (req, res) => {
  try {
    const [result] = await db.query('DELETE FROM tasks WHERE id = ? AND user_id = ?', [req.params.id, req.session.userId]);
    if (!result.affectedRows) return res.status(404).json({ success: false, message: 'Task not found' });
    res.json({ success: true, message: 'Task deleted' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
