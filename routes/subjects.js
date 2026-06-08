// routes/subjects.js — CRUD for subjects/courses (filtered by user_id)
const express = require('express');
const router  = express.Router();
const db      = require('../middleware/db');

// GET /api/subjects — list all subjects with task counts
router.get('/', async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT s.*,
        COUNT(t.id)                                          AS total_tasks,
        SUM(t.status = 'completed')                          AS completed_tasks,
        SUM(t.status = 'pending' OR t.status = 'in_progress') AS pending_tasks
      FROM subjects s
      LEFT JOIN tasks t ON t.subject_id = s.id AND t.user_id = s.user_id
      WHERE s.user_id = ?
      GROUP BY s.id
      ORDER BY s.name
    `, [req.session.userId]);
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/subjects/:id
router.get('/:id', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM subjects WHERE id = ? AND user_id = ?', [req.params.id, req.session.userId]);
    if (!rows.length) return res.status(404).json({ success: false, message: 'Subject not found' });
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/subjects — create
router.post('/', async (req, res) => {
  const { name, color, teacher, schedule_notes } = req.body;
  if (!name) return res.status(400).json({ success: false, message: 'Subject name is required' });
  try {
    const [result] = await db.query(
      'INSERT INTO subjects (user_id, name, color, teacher, schedule_notes) VALUES (?, ?, ?, ?, ?)',
      [req.session.userId, name, color || '#6366f1', teacher || null, schedule_notes || null]
    );
    const [rows] = await db.query('SELECT * FROM subjects WHERE id = ?', [result.insertId]);
    res.status(201).json({ success: true, data: rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// PUT /api/subjects/:id — update
router.put('/:id', async (req, res) => {
  const { name, color, teacher, schedule_notes } = req.body;
  try {
    const [result] = await db.query(
      'UPDATE subjects SET name=?, color=?, teacher=?, schedule_notes=? WHERE id=? AND user_id=?',
      [name, color || '#6366f1', teacher || null, schedule_notes || null, req.params.id, req.session.userId]
    );
    if (!result.affectedRows) return res.status(404).json({ success: false, message: 'Subject not found' });
    const [rows] = await db.query('SELECT * FROM subjects WHERE id = ?', [req.params.id]);
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// DELETE /api/subjects/:id
router.delete('/:id', async (req, res) => {
  try {
    await db.query('UPDATE tasks SET subject_id = NULL WHERE subject_id = ? AND user_id = ?', [req.params.id, req.session.userId]);
    const [result] = await db.query('DELETE FROM subjects WHERE id = ? AND user_id = ?', [req.params.id, req.session.userId]);
    if (!result.affectedRows) return res.status(404).json({ success: false, message: 'Subject not found' });
    res.json({ success: true, message: 'Subject deleted' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
