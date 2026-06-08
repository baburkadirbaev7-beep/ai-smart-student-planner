// routes/auth.js — Email-based authentication with email verification
'use strict';
const express  = require('express');
const router   = express.Router();
const bcrypt   = require('bcryptjs');
const crypto   = require('crypto');
const db       = require('../middleware/db');
const { sendVerificationEmail, sendPasswordResetEmail } = require('../mailer');

// ── Helper: generate secure 64-char hex token ─────────────────
function generateToken() {
  return crypto.randomBytes(32).toString('hex');
}

// ─────────────────────────────────────────────────────────────
// POST /api/auth/register
// Body: { email, full_name, password }
// ─────────────────────────────────────────────────────────────
router.post('/register', async (req, res) => {
  const { email, full_name, password } = req.body;

  // Validate input
  if (!email || !full_name || !password) {
    return res.status(400).json({ success: false, message: 'Email, to\'liq ism va parol talab qilinadi.' });
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return res.status(400).json({ success: false, message: 'Email manzil noto\'g\'ri formatda.' });
  }
  if (full_name.trim().length < 2 || full_name.trim().length > 100) {
    return res.status(400).json({ success: false, message: 'To\'liq ism 2-100 belgi bo\'lishi kerak.' });
  }
  if (password.length < 6) {
    return res.status(400).json({ success: false, message: 'Parol kamida 6 ta belgi bo\'lishi kerak.' });
  }

  try {
    // Check if email is already taken
    const [existing] = await db.query('SELECT id, is_verified FROM users WHERE email = ?', [email.trim().toLowerCase()]);
    if (existing.length) {
      if (existing[0].is_verified) {
        return res.status(409).json({ success: false, message: 'Bu email manzil allaqachon ro\'yxatdan o\'tgan.' });
      } else {
        // Email exists but not verified — resend verification email
        const newToken = generateToken();
        await db.query('UPDATE users SET verification_token = ? WHERE email = ?', [newToken, email.trim().toLowerCase()]);
        await sendVerificationEmail(email.trim().toLowerCase(), full_name.trim(), newToken);
        return res.status(200).json({
          success: true,
          needsVerification: true,
          message: 'Tasdiqlash xati qayta yuborildi. Pochtangizni tekshiring.'
        });
      }
    }

    const hash  = await bcrypt.hash(password, 12);
    const token = generateToken();

    await db.query(
      'INSERT INTO users (email, full_name, password_hash, is_verified, verification_token) VALUES (?, ?, ?, 0, ?)',
      [email.trim().toLowerCase(), full_name.trim(), hash, token]
    );

    // Send verification email (non-blocking for response — await for errors)
    try {
      await sendVerificationEmail(email.trim().toLowerCase(), full_name.trim(), token);
    } catch (mailErr) {
      console.error('❌ Failed to send verification email:', mailErr.message);
      // Still return success — user is registered, just email may not arrive
    }

    res.status(201).json({
      success: true,
      needsVerification: true,
      message: 'Ro\'yxatdan o\'tdingiz! Pochtangizni tekshiring va tasdiqlash havolasini bosing.'
    });

  } catch (err) {
    console.error('Register error:', err.message);
    res.status(500).json({ success: false, message: 'Ro\'yxatdan o\'tishda xatolik yuz berdi.' });
  }
});

// ─────────────────────────────────────────────────────────────
// POST /api/auth/login
// Body: { email, password }
// ─────────────────────────────────────────────────────────────
router.post('/login', async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ success: false, message: 'Email va parol talab qilinadi.' });
  }

  try {
    const [rows] = await db.query(
      'SELECT id, email, full_name, password_hash, is_verified FROM users WHERE email = ?',
      [email.trim().toLowerCase()]
    );

    if (!rows.length) {
      return res.status(401).json({ success: false, message: 'Email yoki parol noto\'g\'ri.' });
    }

    const user  = rows[0];
    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) {
      return res.status(401).json({ success: false, message: 'Email yoki parol noto\'g\'ri.' });
    }

    // Block unverified users
    if (!user.is_verified) {
      return res.status(403).json({
        success: false,
        unverified: true,
        message: 'Pochtangiz tasdiqlanmagan. Iltimos, email pochtangizni tekshiring.'
      });
    }

    req.session.userId   = user.id;
    req.session.email    = user.email;
    req.session.fullName = user.full_name;

    res.json({
      success: true,
      data: { id: user.id, email: user.email, full_name: user.full_name }
    });

  } catch (err) {
    console.error('Login error:', err.message);
    res.status(500).json({ success: false, message: 'Kirishda xatolik yuz berdi.' });
  }
});

// ─────────────────────────────────────────────────────────────
// GET /api/auth/verify?token=<hex>
// ─────────────────────────────────────────────────────────────
router.get('/verify', async (req, res) => {
  const { token } = req.query;

  if (!token || token.length !== 64) {
    return res.redirect('/?verified=error');
  }

  try {
    const [rows] = await db.query(
      'SELECT id, is_verified FROM users WHERE verification_token = ?',
      [token]
    );

    if (!rows.length) {
      return res.redirect('/?verified=error');
    }

    if (rows[0].is_verified) {
      return res.redirect('/?verified=already');
    }

    await db.query(
      'UPDATE users SET is_verified = 1, verification_token = NULL WHERE id = ?',
      [rows[0].id]
    );

    res.redirect('/?verified=1');

  } catch (err) {
    console.error('Verify error:', err.message);
    res.redirect('/?verified=error');
  }
});

// ─────────────────────────────────────────────────────────────
// POST /api/auth/logout
// ─────────────────────────────────────────────────────────────
router.post('/logout', (req, res) => {
  req.session.destroy(err => {
    if (err) return res.status(500).json({ success: false, message: 'Chiqishda xatolik.' });
    res.clearCookie('connect.sid');
    res.json({ success: true, message: 'Muvaffaqiyatli chiqdingiz.' });
  });
});

// ─────────────────────────────────────────────────────────────
// GET /api/auth/me — current user info
// ─────────────────────────────────────────────────────────────
router.get('/me', (req, res) => {
  if (!req.session || !req.session.userId) {
    return res.status(401).json({ success: false, message: 'Tizimga kirmagan.' });
  }
  res.json({
    success: true,
    data: {
      id:        req.session.userId,
      email:     req.session.email,
      full_name: req.session.fullName
    }
  });
});

// ─────────────────────────────────────────────────────────────
// POST /api/auth/forgot-password
// Body: { email, lang }
// ─────────────────────────────────────────────────────────────
router.post('/forgot-password', async (req, res) => {
  const { email, lang = 'uz' } = req.body;

  const msgs = {
    email_required: {
      en: 'Email is required.',
      ru: 'Требуется адрес электронной почты.',
      uz: 'Email manzil talab qilinadi.'
    },
    security_success: {
      en: 'If this email is registered, a password reset link has been sent.',
      ru: 'Если этот email зарегистрирован, ссылка для сброса пароля была отправлена.',
      uz: 'Agar ushbu email ro\'yxatdan o\'tgan bo\'lsa, parolni tiklash havolasi yuborildi.'
    },
    success: {
      en: 'Password reset link has been sent to your email. Please check your inbox.',
      ru: 'Ссылка для сброса пароля отправлена на ваш email. Пожалуйста, проверьте почту.',
      uz: 'Parolni tiklash havolasi emailingizga yuborildi. Iltimos, pochtangizni tekshiring.'
    },
    error: {
      en: 'An error occurred while processing your request.',
      ru: 'Произошла ошибка при обработке вашего запроса.',
      uz: 'So\'rovni amalga oshirishda xatolik yuz berdi.'
    }
  };

  if (!email) {
    return res.status(400).json({ success: false, message: msgs.email_required[lang] || msgs.email_required.en });
  }

  try {
    const [users] = await db.query(
      'SELECT id, full_name, email FROM users WHERE email = ?',
      [email.trim().toLowerCase()]
    );

    if (!users.length) {
      return res.json({
        success: true,
        message: msgs.security_success[lang] || msgs.security_success.en
      });
    }

    const user = users[0];
    const token = generateToken();
    const expires = new Date(Date.now() + 3600000); // 1 hour

    await db.query(
      'UPDATE users SET reset_token = ?, reset_token_expires = ? WHERE id = ?',
      [token, expires, user.id]
    );

    await sendPasswordResetEmail(user.email, user.full_name, token, lang);

    res.json({
      success: true,
      message: msgs.success[lang] || msgs.success.en
    });

  } catch (err) {
    console.error('Forgot password error:', err.message);
    res.status(500).json({ success: false, message: msgs.error[lang] || msgs.error.en });
  }
});

// ─────────────────────────────────────────────────────────────
// POST /api/auth/reset-password
// Body: { token, password, lang }
// ─────────────────────────────────────────────────────────────
router.post('/reset-password', async (req, res) => {
  const { token, password, lang = 'uz' } = req.body;

  const msgs = {
    req_fields: {
      en: 'Token and new password are required.',
      ru: 'Токен и новый пароль обязательны для заполнения.',
      uz: 'Token va yangi parol talab qilinadi.'
    },
    pwd_len: {
      en: 'Password must be at least 6 characters long.',
      ru: 'Пароль должен состоять не менее чем из 6 символов.',
      uz: 'Parol kamida 6 ta belgi bo\'lishi kerak.'
    },
    invalid_token: {
      en: 'Invalid or expired reset link. Please request password reset again.',
      ru: 'Недействительная или просроченная ссылка для сброса. Пожалуйста, запросите сброс заново.',
      uz: 'Havola yaroqsiz yoki muddati o\'tgan. Iltimos, parolni tiklash so\'rovini qayta yuboring.'
    },
    success: {
      en: 'Password reset successful! You can now log in with your new password.',
      ru: 'Пароль успешно изменен! Теперь вы можете войти с новым паролем.',
      uz: 'Parolingiz muvaffaqiyatli o\'zgartirildi! Endi yangi parol bilan kirishingiz mumkin.'
    },
    error: {
      en: 'An error occurred while resetting password.',
      ru: 'Произошла ошибка при сбросе пароля.',
      uz: 'Parolni o\'zgartirishda xatolik yuz berdi.'
    }
  };

  if (!token || !password) {
    return res.status(400).json({ success: false, message: msgs.req_fields[lang] || msgs.req_fields.en });
  }
  if (password.length < 6) {
    return res.status(400).json({ success: false, message: msgs.pwd_len[lang] || msgs.pwd_len.en });
  }

  try {
    const [users] = await db.query(
      'SELECT id FROM users WHERE reset_token = ? AND reset_token_expires > NOW()',
      [token]
    );

    if (!users.length) {
      return res.status(400).json({
        success: false,
        message: msgs.invalid_token[lang] || msgs.invalid_token.en
      });
    }

    const user = users[0];
    const hash = await bcrypt.hash(password, 12);

    await db.query(
      'UPDATE users SET password_hash = ?, reset_token = NULL, reset_token_expires = NULL WHERE id = ?',
      [hash, user.id]
    );

    res.json({
      success: true,
      message: msgs.success[lang] || msgs.success.en
    });

  } catch (err) {
    console.error('Reset password error:', err.message);
    res.status(500).json({ success: false, message: msgs.error[lang] || msgs.error.en });
  }
});

module.exports = router;
