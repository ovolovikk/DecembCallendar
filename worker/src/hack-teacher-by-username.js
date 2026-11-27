// ============================================================================
// HACK (костыль): teacher access by @username.
//
// Why: a bot can't look up a Telegram id from a username, and we didn't have the
// teacher's id when setting up. So TEACHER_USERNAMES lists usernames, and the first
// message from that username pins its id in the `teachers` table. From then on access
// is bound to the id, so a later rename/takeover of the username gives nothing.
//
// Proper fix: put her numeric id in TEACHER_IDS (wrangler.toml), set
// TEACHER_USERNAMES = "", then delete this file, hack-teacher-pin.sql and its test.
// ============================================================================

const list = v => String(v || "").split(",").map(s => s.trim().replace(/^@/, "").toLowerCase()).filter(Boolean);

/** Ids of teachers pinned by username. */
export async function pinnedTeacherIds(env) {
  if (!list(env.TEACHER_USERNAMES).length) return [];
  const { results } = await env.DB.prepare("SELECT tg_id FROM teachers").all();
  return results.map(r => String(r.tg_id));
}

/** First message from a listed username pins that account's id (later ones are ignored). */
export async function pinTeacher(env, from) {
  const u = (from?.username || "").toLowerCase();
  if (!u || !list(env.TEACHER_USERNAMES).includes(u)) return;
  await env.DB.prepare("INSERT OR IGNORE INTO teachers (username, tg_id, pinned_at) VALUES (?1, ?2, ?3)")
    .bind(u, from.id, new Date().toISOString()).run();
}
