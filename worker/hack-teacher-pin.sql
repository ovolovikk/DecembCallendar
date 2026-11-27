-- HACK (костыль): see src/hack-teacher-by-username.js.
-- Teachers listed by @username in TEACHER_USERNAMES, pinned to their Telegram id on first message.
CREATE TABLE IF NOT EXISTS teachers (
  username TEXT PRIMARY KEY,
  tg_id INTEGER NOT NULL,
  pinned_at TEXT
);
