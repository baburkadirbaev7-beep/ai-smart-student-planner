-- ============================================================
-- AI Smart Student Planner v3.0 — Database Schema
-- Email-based auth with email verification
-- ============================================================

CREATE DATABASE IF NOT EXISTS student_planner
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE student_planner;

-- Отключаем проверку внешних ключей для пересоздания
SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS study_sessions;
DROP TABLE IF EXISTS tasks;
DROP TABLE IF EXISTS subjects;
DROP TABLE IF EXISTS users;

SET FOREIGN_KEY_CHECKS = 1;

-- ─────────────────────────────────────────────
-- USERS (email-based auth + verification)
-- ─────────────────────────────────────────────
CREATE TABLE users (
  id                  INT           AUTO_INCREMENT PRIMARY KEY,
  email               VARCHAR(255)  NOT NULL UNIQUE,
  full_name           VARCHAR(100)  NOT NULL,
  password_hash       VARCHAR(255)  NOT NULL,
  is_verified         TINYINT(1)    NOT NULL DEFAULT 0,
  verification_token  VARCHAR(128)  NULL,
  reset_token         VARCHAR(128)  NULL,
  reset_token_expires DATETIME      NULL,
  ai_requests_today   INT           NOT NULL DEFAULT 0,
  last_ai_request_date DATE          NULL,
  created_at          TIMESTAMP     DEFAULT CURRENT_TIMESTAMP
);

-- ─────────────────────────────────────────────
-- SUBJECTS / COURSES
-- ─────────────────────────────────────────────
CREATE TABLE subjects (
  id              INT          AUTO_INCREMENT PRIMARY KEY,
  user_id         INT          NOT NULL,
  name            VARCHAR(100) NOT NULL,
  color           VARCHAR(7)   NOT NULL DEFAULT '#6366f1',
  teacher         VARCHAR(100),
  schedule_notes  TEXT,
  created_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- ─────────────────────────────────────────────
-- TASKS / ASSIGNMENTS
-- ─────────────────────────────────────────────
CREATE TABLE tasks (
  id          INT          AUTO_INCREMENT PRIMARY KEY,
  user_id     INT          NOT NULL,
  subject_id  INT,
  title       VARCHAR(200) NOT NULL,
  description TEXT,
  due_date    DATE,
  priority    ENUM('low','medium','high') NOT NULL DEFAULT 'medium',
  status      ENUM('pending','in_progress','completed') NOT NULL DEFAULT 'pending',
  created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id)    REFERENCES users(id)    ON DELETE CASCADE,
  FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE SET NULL
);

-- ─────────────────────────────────────────────
-- STUDY SESSIONS
-- ─────────────────────────────────────────────
CREATE TABLE study_sessions (
  id               INT      AUTO_INCREMENT PRIMARY KEY,
  user_id          INT      NOT NULL,
  subject_id       INT,
  start_time       DATETIME NOT NULL,
  end_time         DATETIME,
  duration_minutes INT,
  notes            TEXT,
  created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id)    REFERENCES users(id)    ON DELETE CASCADE,
  FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE SET NULL
);
