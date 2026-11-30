// Personal calendar link: every link the bot sends carries ?c=<code>, so any browser the student
// opens it in (Telegram's in-app browser forgets its storage) is recognised without « Se connecter ».
// The code is derived from the Telegram id with an HMAC on WEBHOOK_SECRET: always the same for one
// person, and nobody can compute someone else's from their id.
export const SITE = "https://ovolovikk.github.io/DecembCallendar/";
export const LEVEL_PATH = { a2b1: "intermediate/", b2c1: "advanced/" };

const enc = new TextEncoder();
const b64url = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

export async function personalCode(env, tgId) {
  const key = await crypto.subtle.importKey("raw", enc.encode(env.WEBHOOK_SECRET || "dev"), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(`calendar:${tgId}`)));
  return b64url(sig.slice(0, 18)); // 24 chars, matches CODE_RE
}

/** Links the personal code to this Telegram account (idempotent). */
export function ensureCode(db, code, tgId, now = new Date().toISOString()) {
  return db.prepare(`INSERT OR IGNORE INTO students (code, tg_id, linked_at) VALUES (?1, ?2, ?3)`).bind(code, tgId, now).run();
}

export const calendarLink = (level, code) => SITE + (LEVEL_PATH[level] || "") + (code ? `?c=${code}` : "");
