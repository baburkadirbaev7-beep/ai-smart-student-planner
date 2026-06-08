// routes/studySessions.js — Study session tracker (filtered by user_id)
const express = require('express');
const router  = express.Router();
const db      = require('../middleware/db');

// GET /api/sessions — list all sessions
router.get('/', async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT ss.*, s.name AS subject_name, s.color AS subject_color
      FROM study_sessions ss
      LEFT JOIN subjects s ON s.id = ss.subject_id
      WHERE ss.user_id = ?
      ORDER BY ss.start_time DESC
      LIMIT 50
    `, [req.session.userId]);
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/sessions/weekly — get this week's stats per day
router.get('/weekly', async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT
        DAYNAME(start_time)   AS day_name,
        DAYOFWEEK(start_time) AS day_num,
        SUM(duration_minutes) AS total_minutes
      FROM study_sessions
      WHERE user_id = ?
        AND start_time >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)
      GROUP BY DAYNAME(start_time), DAYOFWEEK(start_time)
      ORDER BY day_num
    `, [req.session.userId]);
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/sessions — log a session
router.post('/', async (req, res) => {
  const { subject_id, start_time, end_time, duration_minutes, notes } = req.body;
  try {
    const [result] = await db.query(
      'INSERT INTO study_sessions (user_id, subject_id, start_time, end_time, duration_minutes, notes) VALUES (?, ?, ?, ?, ?, ?)',
      [req.session.userId, subject_id || null, start_time, end_time || null, duration_minutes || null, notes || null]
    );
    const [rows] = await db.query(
      'SELECT ss.*, s.name AS subject_name, s.color AS subject_color FROM study_sessions ss LEFT JOIN subjects s ON s.id=ss.subject_id WHERE ss.id=?',
      [result.insertId]
    );
    res.status(201).json({ success: true, data: rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// DELETE /api/sessions/:id
router.delete('/:id', async (req, res) => {
  try {
    const [result] = await db.query('DELETE FROM study_sessions WHERE id = ? AND user_id = ?', [req.params.id, req.session.userId]);
    if (!result.affectedRows) return res.status(404).json({ success: false, message: 'Session not found' });
    res.json({ success: true, message: 'Session deleted' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
