// D1 queries. A student = a Telegram user; their results are merged over all their browser codes.

export async function saveResult(db, r, now = new Date().toISOString()) {
  const answers = r.answers?.length ? JSON.stringify(r.answers) : null;
  await db.prepare(
    `INSERT INTO results (code, level, day, stars, errors, late, answers, first_at, last_at, notified)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?8, 0)
     ON CONFLICT (code, level, day) DO UPDATE SET
       errors   = CASE WHEN excluded.stars > results.stars THEN excluded.errors ELSE results.errors END,
       late     = CASE WHEN excluded.stars > results.stars THEN excluded.late ELSE results.late END,
       stars    = MAX(results.stars, excluded.stars),
       answers  = COALESCE(excluded.answers, results.answers),
       notified = CASE WHEN excluded.answers IS NOT NULL AND excluded.answers IS NOT results.answers THEN 0 ELSE results.notified END,
       last_at  = excluded.last_at`
  ).bind(r.code, r.level, r.day, r.stars, r.errors ?? null, r.late ? 1 : 0, answers, now).run();
}

export async function linkCode(db, code, user, now = new Date().toISOString()) {
  await db.batch([
    db.prepare(
      `INSERT INTO users (tg_id, first_name, last_name, username, updated_at) VALUES (?1, ?2, ?3, ?4, ?5)
       ON CONFLICT (tg_id) DO UPDATE SET first_name = excluded.first_name, last_name = excluded.last_name,
         username = excluded.username, updated_at = excluded.updated_at`
    ).bind(user.id, user.first_name ?? null, user.last_name ?? null, user.username ?? null, now),
    db.prepare(
      `INSERT INTO students (code, tg_id, linked_at) VALUES (?1, ?2, ?3)
       ON CONFLICT (code) DO UPDATE SET tg_id = excluded.tg_id, linked_at = excluded.linked_at`
    ).bind(code, user.id, now),
  ]);
}

export function userByCode(db, code) {
  return db.prepare(
    `SELECT u.* FROM students s JOIN users u ON u.tg_id = s.tg_id WHERE s.code = ?1`
  ).bind(code).first();
}

export function userById(db, tgId) {
  return db.prepare(`SELECT * FROM users WHERE tg_id = ?1`).bind(tgId).first();
}

/** `today`: the advent day of today (or null): `today_done` = 1 when the student finished it, any level. */
export async function listStudents(db, today = null) {
  const { results } = await db.prepare(
    `SELECT u.tg_id, u.first_name, u.last_name, u.username,
       COALESCE((SELECT SUM(best) FROM (SELECT MAX(r.stars) AS best FROM results r JOIN students s ON s.code = r.code
                 WHERE s.tg_id = u.tg_id GROUP BY r.level, r.day)), 0) AS stars,
       (SELECT COUNT(*) FROM (SELECT 1 FROM results r JOIN students s ON s.code = r.code
                 WHERE s.tg_id = u.tg_id GROUP BY r.level, r.day)) AS days,
       (SELECT COUNT(*) FROM results r JOIN students s ON s.code = r.code
                 WHERE s.tg_id = u.tg_id AND r.answers IS NOT NULL) AS letters,
       EXISTS (SELECT 1 FROM results r JOIN students s ON s.code = r.code
                 WHERE s.tg_id = u.tg_id AND r.day = ?1) AS today_done
     FROM users u
     WHERE EXISTS (SELECT 1 FROM students s WHERE s.tg_id = u.tg_id)
     ORDER BY days DESC, stars DESC, lower(COALESCE(u.first_name, u.username, '')), u.tg_id`
  ).bind(today ?? 0).all();
  return results;
}

export async function levelsOf(db, tgId) {
  const { results } = await db.prepare(
    `SELECT DISTINCT r.level FROM results r JOIN students s ON s.code = r.code WHERE s.tg_id = ?1 ORDER BY r.level`
  ).bind(tgId).all();
  return results.map(x => x.level);
}

export async function calendar(db, tgId, level) {
  const { results } = await db.prepare(
    `SELECT r.day, MAX(r.stars) AS stars, MAX(r.answers IS NOT NULL) AS letter
     FROM results r JOIN students s ON s.code = r.code
     WHERE s.tg_id = ?1 AND r.level = ?2 GROUP BY r.day`
  ).bind(tgId, level).all();
  return results;
}

export async function dayResults(db, tgId, level, day) {
  const { results } = await db.prepare(
    `SELECT r.* FROM results r JOIN students s ON s.code = r.code
     WHERE s.tg_id = ?1 AND r.level = ?2 AND r.day = ?3 ORDER BY r.stars DESC, r.last_at DESC`
  ).bind(tgId, level, day).all();
  return results;
}

export async function pendingLetters(db, code) {
  const { results } = await db.prepare(
    `SELECT * FROM results WHERE code = ?1 AND answers IS NOT NULL AND notified = 0 ORDER BY level, day`
  ).bind(code).all();
  return results;
}

export function setLevel(db, tgId, level, now = new Date().toISOString()) {
  return db.prepare(
    `INSERT INTO prefs (tg_id, level, updated_at) VALUES (?1, ?2, ?3)
     ON CONFLICT (tg_id) DO UPDATE SET level = excluded.level, updated_at = excluded.updated_at`
  ).bind(tgId, level, now).run();
}

export async function levelOf(db, tgId) {
  const row = await db.prepare(`SELECT level FROM prefs WHERE tg_id = ?1`).bind(tgId).first();
  return row?.level ?? null;
}

/** Best stars per level and day over all the student's browsers: { a2b1: { "1": 3 } }. */
export async function progressOf(db, tgId) {
  const { results } = await db.prepare(
    `SELECT r.level, r.day, MAX(r.stars) AS stars FROM results r JOIN students s ON s.code = r.code
     WHERE s.tg_id = ?1 GROUP BY r.level, r.day`
  ).bind(tgId).all();
  const out = {};
  for (const r of results) (out[r.level] ||= {})[r.day] = r.stars;
  return out;
}

export function markNotified(db, code, level, day) {
  return db.prepare(`UPDATE results SET notified = 1 WHERE code = ?1 AND level = ?2 AND day = ?3`).bind(code, level, day).run();
}
