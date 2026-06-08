// routes/ai.js — Groq AI integration with multi-language support
const express = require('express');
const router  = express.Router();
const db      = require('../middleware/db');
require('dotenv').config();

// ─────────────────────────────────────────────
// Helper: build student context string from DB
// ─────────────────────────────────────────────
async function buildStudentContext(userId) {
  try {
    const [tasks] = await db.query(`
      SELECT t.title, t.due_date, t.priority, t.status, s.name AS subject
      FROM tasks t LEFT JOIN subjects s ON s.id = t.subject_id
      WHERE t.user_id = ? AND t.status != 'completed'
      ORDER BY t.due_date ASC
      LIMIT 10
    `, [userId]);

    const [[{ week_minutes }]] = await db.query(`
      SELECT COALESCE(SUM(duration_minutes), 0) AS week_minutes
      FROM study_sessions
      WHERE user_id = ? AND start_time >= DATE_SUB(NOW(), INTERVAL 7 DAY)
    `, [userId]);

    if (!tasks.length) return 'The student currently has no pending tasks.';

    const taskLines = tasks.map(t =>
      `- "${t.title}" (Subject: ${t.subject || 'General'}, Due: ${t.due_date ? new Date(t.due_date).toLocaleDateString() : 'No due date'}, Priority: ${t.priority}, Status: ${t.status})`
    ).join('\n');

    return `Current pending tasks:\n${taskLines}\n\nStudy time this week: ${Math.round(week_minutes / 60 * 10) / 10} hours.`;
  } catch {
    return '';
  }
}

// ─────────────────────────────────────────────
// Language instruction helper
// ─────────────────────────────────────────────
function getLangInstruction(lang) {
  const map = {
    ru: 'ВАЖНО: Отвечай ТОЛЬКО на русском языке. Весь текст должен быть на русском.',
    uz: "MUHIM: Faqat o'zbek tilida javob ber. Barcha matn o'zbek tilida bo'lishi kerak.",
    en: 'Always respond in English.',
  };
  return map[lang] || map.en;
}

// ─────────────────────────────────────────────
// Helper: call Groq API
// ─────────────────────────────────────────────
async function callGroq(messages, maxTokens = 1024, temperature = 0.7) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) throw new Error('GROQ_API_KEY is not defined in environment variables.');

  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type':  'application/json',
      'Authorization': `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model:       'llama-3.3-70b-versatile',
      messages,
      max_tokens:  maxTokens,
      temperature
    })
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error?.message || `HTTP error! status: ${response.status}`);
  }

  const data = await response.json();
  return data.choices?.[0]?.message?.content || '';
}

// ─────────────────────────────────────────────
// Helper: check and update AI daily limit (max 2 per day)
// ─────────────────────────────────────────────
async function checkAndUpdateAILimit(userId, lang) {
  const currentDate = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
  
  const [users] = await db.query(
    'SELECT ai_requests_today, last_ai_request_date FROM users WHERE id = ?',
    [userId]
  );
  
  if (!users.length) {
    throw new Error('User not found');
  }
  
  const user = users[0];
  let todayCount = user.ai_requests_today;
  const lastDate = user.last_ai_request_date ? new Date(user.last_ai_request_date).toISOString().split('T')[0] : null;
  
  if (lastDate !== currentDate) {
    todayCount = 0;
  }
  
  if (todayCount >= 2) {
    const messages = {
      en: 'You have reached your daily limit of 2 AI requests. Please try again tomorrow.',
      ru: 'Вы исчерпали дневной лимит в 2 запроса к ИИ. Пожалуйста, попробуйте завтра.',
      uz: 'Kunlik 2 ta AI so\'rovi limitingiz tugadi. Iltimos, ertaga qayta urinib ko\'ring.'
    };
    const errMsg = messages[lang] || messages.en;
    const error = new Error(errMsg);
    error.statusCode = 429;
    throw error;
  }
  
  await db.query(
    'UPDATE users SET ai_requests_today = ?, last_ai_request_date = ? WHERE id = ?',
    [todayCount + 1, currentDate, userId]
  );
}

// ─────────────────────────────────────────────
// POST /api/ai/chat
// Body: { messages, includeContext, lang }
// ─────────────────────────────────────────────
router.post('/chat', async (req, res) => {
  const { messages = [], includeContext = true, lang = 'en' } = req.body;
  if (!messages.length) return res.status(400).json({ success: false, message: 'No messages provided' });

  try {
    // Check AI daily limit
    try {
      await checkAndUpdateAILimit(req.session.userId, lang);
    } catch (limitErr) {
      if (limitErr.statusCode === 429) {
        return res.status(429).json({ success: false, message: limitErr.message });
      }
      throw limitErr;
    }
    let systemInstruction = `You are StudyBot, a friendly and encouraging AI study assistant for students.
You help with:
- Creating personalised study plans and schedules
- Explaining concepts clearly and simply
- Generating practice questions and quizzes
- Reviewing and prioritising assignments
- Motivating students and reducing study anxiety
- Breaking down complex topics into manageable chunks

Always be encouraging, clear, and practical. Format your responses with clear structure using bullet points or numbered lists when helpful. Keep responses concise but thorough.

${getLangInstruction(lang)}`;

    if (includeContext) {
      const context = await buildStudentContext(req.session.userId);
      if (context) {
        systemInstruction += `\n\nStudent's current academic context:\n${context}`;
      }
    }

    const groqMessages = [
      { role: 'system', content: systemInstruction },
      ...messages.map(m => ({
        role:    m.role === 'user' ? 'user' : 'assistant',
        content: m.content
      }))
    ];

    const reply = await callGroq(groqMessages, 1024, 0.7);
    res.json({ success: true, data: { reply } });
  } catch (err) {
    console.error('Groq chat error:', err.message);
    res.status(500).json({ success: false, message: 'AI service error: ' + err.message });
  }
});

// ─────────────────────────────────────────────
// POST /api/ai/study-tip
// Body: { lang }
// ─────────────────────────────────────────────
router.post('/study-tip', async (req, res) => {
  const { lang = 'en' } = req.body;
  try {
    const context = await buildStudentContext(req.session.userId);
    const langNote = getLangInstruction(lang);
    const prompt = `You are a study coach. ${langNote} Give ONE short, specific, actionable study tip for today (2-3 sentences max). Make it practical and motivating.${context ? `\n\nStudent context:\n${context}` : ''}\n\nRespond with ONLY the tip text, no intro phrases.`;

    const tip = await callGroq([{ role: 'user', content: prompt }], 256, 0.7);
    res.json({ success: true, data: { tip: tip.trim() } });
  } catch (err) {
    console.error('Groq study-tip error:', err.message);
    res.status(500).json({ success: false, message: 'AI service error: ' + err.message });
  }
});

// ─────────────────────────────────────────────
// POST /api/ai/study-plan
// Body: { daysAvailable, lang }
// ─────────────────────────────────────────────
router.post('/study-plan', async (req, res) => {
  const { daysAvailable = 7, lang = 'en' } = req.body;
  try {
    // Check AI daily limit
    try {
      await checkAndUpdateAILimit(req.session.userId, lang);
    } catch (limitErr) {
      if (limitErr.statusCode === 429) {
        return res.status(429).json({ success: false, message: limitErr.message });
      }
      throw limitErr;
    }
    const context = await buildStudentContext(req.session.userId);
    const langNote = getLangInstruction(lang);
    const prompt = `You are a study planner. ${langNote} Create a detailed, realistic ${daysAvailable}-day study plan for the student below.
Structure it day by day with specific time blocks. Be realistic about study durations (Pomodoro technique: 25 min study, 5 min break).
Format as a clear schedule.

${context}

Generate the study plan:`;

    const plan = await callGroq([{ role: 'user', content: prompt }], 1536, 0.7);
    res.json({ success: true, data: { plan: plan.trim() } });
  } catch (err) {
    console.error('Groq study-plan error:', err.message);
    res.status(500).json({ success: false, message: 'AI service error: ' + err.message });
  }
});

module.exports = router;
