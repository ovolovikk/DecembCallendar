// Sends finished days to the teacher's bot (Cloudflare Worker) and links this browser to Telegram.
import { API, BOT } from "../config.js";

const CODE_KEY = "avent-code";
const NAME_KEY = "avent-tg-name";

export const syncEnabled = () => !!(API && BOT);

let urlCode = null;
/** Links from the bot carry the student's personal code (?c=): this browser takes it over, so the
 *  student is recognised even where storage was wiped (Telegram's in-app browser). */
export function adoptCode(params) {
  const c = params.get("c");
  if (!c || !/^[A-Za-z0-9_-]{16,64}$/.test(c)) return;
  urlCode = c;
  try {
    if (localStorage.getItem(CODE_KEY) !== c) { localStorage.setItem(CODE_KEY, c); localStorage.removeItem(NAME_KEY); }
  } catch (e) { /* storage blocked: urlCode still works for this visit */ }
  const u = new URL(location.href); u.searchParams.delete("c");
  history.replaceState(history.state, "", u);
}

/** Random id of this browser, shared by both levels. */
export function getCode() {
  if (urlCode) return urlCode;
  try {
    let c = localStorage.getItem(CODE_KEY);
    if (!c) {
      const b = crypto.getRandomValues(new Uint8Array(18));
      c = btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
      localStorage.setItem(CODE_KEY, c);
    }
    return c;
  } catch (e) { return null; }
}

export const linkUrl = () => `https://t.me/${BOT}?start=${getCode()}`;
export function linkedName() { try { return localStorage.getItem(NAME_KEY); } catch (e) { return null; } }

/** Asks the bot whether this browser is linked. `level`: only when it came from the teacher's link. */
export async function checkStatus(level = null) {
  const code = getCode();
  if (!syncEnabled() || !code) return null;
  try {
    const q = `code=${encodeURIComponent(code)}${level ? `&level=${encodeURIComponent(level)}` : ""}`;
    const r = await fetch(`${API}/api/status?${q}`, { cache: "no-store" });
    if (!r.ok) return null;
    const s = await r.json();
    try { s.linked ? localStorage.setItem(NAME_KEY, s.name || "✓") : localStorage.removeItem(NAME_KEY); } catch (e) { /* ignore */ }
    return s;
  } catch (e) { return null; }
}

let flushing = null;
/** Sends queued results; keeps them for later if offline. */
export function flush(store) {
  if (!syncEnabled() || flushing) return flushing;
  flushing = (async () => {
    const code = getCode();
    let sent = 0;
    while (store.prog.outbox.length) {
      const e = store.prog.outbox[0];
      let r;
      try {
        r = await fetch(`${API}/api/result`, {
          method: "POST", headers: { "content-type": "application/json" },
          body: JSON.stringify({ code, level: e.level, day: e.day, stars: e.stars, errors: e.errors ?? 0, late: !!e.late, answers: e.answers ?? null }),
        });
      } catch (err) { break; } // offline: retry later
      if (r.status >= 500) break;
      store.shiftOutbox(); // 2xx sent, 4xx malformed: drop either way
      sent++;
    }
    return sent;
  })().finally(() => { flushing = null; });
  return flushing;
}
