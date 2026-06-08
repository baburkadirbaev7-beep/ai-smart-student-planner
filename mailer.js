// mailer.js — Nodemailer transporter & email helpers
'use strict';
require('dotenv').config();
const nodemailer = require('nodemailer');

// ── Create reusable transporter ────────────────────────────────
const transporter = nodemailer.createTransport({
  host:   process.env.EMAIL_HOST || 'smtp.gmail.com',
  port:   parseInt(process.env.EMAIL_PORT, 10) || 587,
  secure: false,          // TLS (STARTTLS) on port 587
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
  tls: {
    rejectUnauthorized: false  // allow self-signed in dev
  }
});

// ── Verify connection on startup (optional, logs result) ───────
transporter.verify(function (error) {
  if (error) {
    console.error('❌ Mailer connection error:', error.message);
  } else {
    console.log('✅ Mailer ready — Gmail SMTP connected');
  }
});

// ── Send verification email ────────────────────────────────────
/**
 * @param {string} toEmail    Recipient email address
 * @param {string} fullName   Recipient's full name
 * @param {string} token      64-char hex verification token
 */
async function sendVerificationEmail(toEmail, fullName, token) {
  const appUrl   = process.env.APP_URL || 'http://localhost:3000';
  const verifyUrl = `${appUrl}/api/auth/verify?token=${token}`;

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>Verify your StudyAI account</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body  { background: #0f0f1a; font-family: 'Segoe UI', Arial, sans-serif; color: #e2e8f0; }
    .wrap { max-width: 560px; margin: 40px auto; background: #1a1a2e; border-radius: 16px; overflow: hidden; border: 1px solid rgba(139,92,246,0.25); }
    .hero { background: linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%); padding: 40px 32px; text-align: center; }
    .logo { font-size: 36px; font-weight: 800; color: #fff; letter-spacing: -1px; }
    .logo span { color: #c4b5fd; }
    .hero-sub { color: rgba(255,255,255,0.8); font-size: 14px; margin-top: 6px; }
    .body  { padding: 36px 32px; }
    .greeting { font-size: 20px; font-weight: 600; color: #f1f5f9; margin-bottom: 12px; }
    .text { font-size: 15px; color: #94a3b8; line-height: 1.7; margin-bottom: 28px; }
    .btn  { display: inline-block; background: linear-gradient(135deg, #6366f1, #8b5cf6); color: #fff !important; text-decoration: none; padding: 14px 36px; border-radius: 10px; font-size: 15px; font-weight: 700; letter-spacing: 0.3px; }
    .btn-wrap { text-align: center; margin-bottom: 28px; }
    .divider { border: none; border-top: 1px solid rgba(255,255,255,0.08); margin: 24px 0; }
    .link-note { font-size: 12px; color: #64748b; line-height: 1.6; }
    .link-note a { color: #818cf8; word-break: break-all; }
    .footer { text-align: center; padding: 20px 32px; font-size: 12px; color: #475569; background: #12121f; }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="hero">
      <div class="logo">Study<span>AI</span></div>
      <div class="hero-sub">Smart Student Planner</div>
    </div>
    <div class="body">
      <p class="greeting">Salom, ${fullName}! 👋</p>
      <p class="text">
        StudyAI ga ro'yxatdan o'tganingiz uchun rahmat!<br/>
        Hisobingizni faollashtirish uchun quyidagi tugmani bosing:
      </p>
      <div class="btn-wrap">
        <a class="btn" href="${verifyUrl}" target="_blank">✅ Pochta manzilini tasdiqlash</a>
      </div>
      <hr class="divider"/>
      <p class="link-note">
        Agar tugma ishlamasa, quyidagi havolani brauzeringizga ko'chiring:<br/>
        <a href="${verifyUrl}">${verifyUrl}</a>
      </p>
      <hr class="divider"/>
      <p class="link-note">
        Bu xat siz tomonidan so'ralgan. Agar siz ro'yxatdan o'tmagan bo'lsangiz — shunchaki e'tibor bermang.<br/>
        Tasdiqlash havolasi <strong>24 soat</strong> amal qiladi.
      </p>
    </div>
    <div class="footer">
      © 2025 StudyAI Smart Planner. Barcha huquqlar himoyalangan.
    </div>
  </div>
</body>
</html>
  `.trim();

  const info = await transporter.sendMail({
    from:    `"StudyAI Planner" <${process.env.EMAIL_USER}>`,
    to:      toEmail,
    subject: '✅ StudyAI — Pochta manzilingizni tasdiqlang',
    html,
    text: `Salom ${fullName}! Hisobingizni faollashtirish uchun quyidagi havolaga o'ting: ${verifyUrl}`
  });

  console.log(`📧 Verification email sent to ${toEmail} — Message ID: ${info.messageId}`);
  return info;
}

// ── Send password reset email ──────────────────────────────────
/**
 * @param {string} toEmail    Recipient email address
 * @param {string} fullName   Recipient's full name
 * @param {string} token      64-char hex reset token
 * @param {string} lang       User preferred language ('en', 'ru', 'uz')
 */
async function sendPasswordResetEmail(toEmail, fullName, token, lang = 'uz') {
  const appUrl   = process.env.APP_URL || 'http://localhost:3000';
  const resetUrl = `${appUrl}/?reset_token=${token}`;

  const translations = {
    en: {
      subject: '🔑 StudyAI — Password Reset Link',
      title: 'Password Reset Request',
      greeting: `Hello, ${fullName}!`,
      text: 'We received a request to reset your password. Click the button below to set a new password:',
      btn: '🔑 Reset Password',
      linkNote: 'If the button does not work, copy this link into your browser:',
      expireNote: 'This password reset link will expire in 1 hour. If you did not request this, you can safely ignore this email.'
    },
    ru: {
      subject: '🔑 StudyAI — Сброс пароля',
      title: 'Запрос на сброс пароля',
      greeting: `Здравствуйте, ${fullName}!`,
      text: 'Мы получили запрос на сброс вашего пароля. Нажмите кнопку ниже, чтобы установить новый пароль:',
      btn: '🔑 Сбросить пароль',
      linkNote: 'Если кнопка не работает, скопируйте эту ссылку в браузер:',
      expireNote: 'Ссылка на сброс пароля действительна в течение 1 часа. Если вы не запрашивали сброс, просто проигнорируйте это письмо.'
    },
    uz: {
      subject: '🔑 StudyAI — Parolni qayta tiklash',
      title: 'Parolni tiklash so\'rovi',
      greeting: `Salom, ${fullName}!`,
      text: 'Biz parolingizni tiklash bo\'yicha so\'rov oldik. Yangi parol o\'rnatish uchun quyidagi tugmani bosing:',
      btn: '🔑 Parolni tiklash',
      linkNote: 'Agar tugma ishlamasa, quyidagi havolani brauzeringizga ko\'chiring:',
      expireNote: 'Ushbu havola 1 soat davomida amal qiladi. Agar siz parolni tiklashni so\'ramagan bo\'lsangiz, shunchaki e\'tibor bermang.'
    }
  };

  const t = translations[lang] || translations.uz;

  const html = `
<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>${t.title}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body  { background: #0f0f1a; font-family: 'Segoe UI', Arial, sans-serif; color: #e2e8f0; }
    .wrap { max-width: 560px; margin: 40px auto; background: #1a1a2e; border-radius: 16px; overflow: hidden; border: 1px solid rgba(139,92,246,0.25); }
    .hero { background: linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%); padding: 40px 32px; text-align: center; }
    .logo { font-size: 36px; font-weight: 800; color: #fff; letter-spacing: -1px; }
    .logo span { color: #c4b5fd; }
    .hero-sub { color: rgba(255,255,255,0.8); font-size: 14px; margin-top: 6px; }
    .body  { padding: 36px 32px; }
    .greeting { font-size: 20px; font-weight: 600; color: #f1f5f9; margin-bottom: 12px; }
    .text { font-size: 15px; color: #94a3b8; line-height: 1.7; margin-bottom: 28px; }
    .btn  { display: inline-block; background: linear-gradient(135deg, #6366f1, #8b5cf6); color: #fff !important; text-decoration: none; padding: 14px 36px; border-radius: 10px; font-size: 15px; font-weight: 700; letter-spacing: 0.3px; }
    .btn-wrap { text-align: center; margin-bottom: 28px; }
    .divider { border: none; border-top: 1px solid rgba(255,255,255,0.08); margin: 24px 0; }
    .link-note { font-size: 12px; color: #64748b; line-height: 1.6; }
    .link-note a { color: #818cf8; word-break: break-all; }
    .footer { text-align: center; padding: 20px 32px; font-size: 12px; color: #475569; background: #12121f; }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="hero">
      <div class="logo">Study<span>AI</span></div>
      <div class="hero-sub">Smart Student Planner</div>
    </div>
    <div class="body">
      <p class="greeting">${t.greeting} 👋</p>
      <p class="text">
        ${t.text}
      </p>
      <div class="btn-wrap">
        <a class="btn" href="${resetUrl}" target="_blank">${t.btn}</a>
      </div>
      <hr class="divider"/>
      <p class="link-note">
        ${t.linkNote}<br/>
        <a href="${resetUrl}">${resetUrl}</a>
      </p>
      <hr class="divider"/>
      <p class="link-note">
        ${t.expireNote}
      </p>
    </div>
    <div class="footer">
      © 2025 StudyAI Smart Planner. Barcha huquqlar himoyalangan.
    </div>
  </div>
</body>
</html>
  `.trim();

  const info = await transporter.sendMail({
    from:    `"StudyAI Planner" <${process.env.EMAIL_USER}>`,
    to:      toEmail,
    subject: t.subject,
    html,
    text: `${t.greeting} ${t.text} ${resetUrl}`
  });

  console.log(`📧 Password reset email sent to ${toEmail} — Message ID: ${info.messageId}`);
  return info;
}

module.exports = { sendVerificationEmail, sendPasswordResetEmail };
