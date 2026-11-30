-- Telegram users (students and teachers who linked a calendar).
CREATE TABLE IF NOT EXISTS users (
  tg_id INTEGER PRIMARY KEY,
  first_name TEXT,
  last_name TEXT,
  username TEXT,
  updated_at TEXT
);
-- One random code per browser; a student may have several (phone + laptop).
CREATE TABLE IF NOT EXISTS students (
  code TEXT PRIMARY KEY,
  tg_id INTEGER NOT NULL,
  linked_at TEXT
);
CREATE INDEX IF NOT EXISTS students_tg ON students(tg_id);
-- Best result per browser code, level and day. Results may arrive before the code is linked.
CREATE TABLE IF NOT EXISTS results (
  code TEXT NOT NULL,
  level TEXT NOT NULL,
  day INTEGER NOT NULL,
  stars INTEGER NOT NULL,
  errors INTEGER,
  late INTEGER NOT NULL DEFAULT 0,
  answers TEXT,
  first_at TEXT,
  last_at TEXT,
  notified INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (code, level, day)
);
-- Per student: the level of the last teacher link they opened (restored on a new device).
CREATE TABLE IF NOT EXISTS prefs (
  tg_id INTEGER PRIMARY KEY,
  level TEXT,
  updated_at TEXT
);
-- Daily reminder already sent (one per student and day).
CREATE TABLE IF NOT EXISTS reminders (
  tg_id INTEGER NOT NULL,
  day INTEGER NOT NULL,
  sent_at TEXT,
  PRIMARY KEY (tg_id, day)
);
