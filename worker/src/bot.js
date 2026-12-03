// Telegram side: students link their calendar with /start <code>; teachers browse students and days.
import * as db from "./db.js";
import { LEVELS, CODE_RE } from "./validate.js";
import { pinnedTeacherIds, pinTeacher } from "./hack-teacher-by-username.js"; // HACK, see file
import { adventDay, sendTestReminder } from "./remind.js";
import { rosterLevel } from "./roster.js";
import { personalCode, calendarLink } from "./personal.js";

const PAGE = 10;
const MAX_TEXT = 3900; // Telegram limit is 4096

export const esc = s => String(s ?? "").replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
export const nameOf = u => {
  const n = [u?.first_name, u?.last_name].filter(Boolean).join(" ").trim();
  return n || (u?.username ? "@" + u.username : "Élève sans nom");
};
const list = v => String(v || "").split(",").map(s => s.trim()).filter(Boolean);

/** Teacher ids from config (+ the username hack, see hack-teacher-by-username.js). */
export async function teachers(env) {
  return [...new Set([...list(env.TEACHER_IDS), ...(await pinnedTeacherIds(env))])];
}
const isTeacher = async (env, id) => (await teachers(env)).includes(String(id));
const starBar = n => "⭐".repeat(n) + "☆".repeat(3 - n);
const fmtDate = (iso, env) => {
  try {
    return new Date(iso).toLocaleString("fr-FR", { timeZone: env.TIMEZONE || "Europe/Kyiv", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  } catch { return iso; }
};
const cut = s => (s.length > MAX_TEXT ? s.slice(0, MAX_TEXT - 1) + "…" : s);

export async function tg(env, method, body) {
  const r = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
  });
  const j = await r.json().catch(() => ({ ok: false }));
  if (!j.ok) console.log("telegram error", method, JSON.stringify(j).slice(0, 300));
  return j;
}
const send = (env, chat_id, view) => tg(env, "sendMessage", { chat_id, parse_mode: "HTML", disable_web_page_preview: true, ...view });
const edit = (env, msg, view) => tg(env, "editMessageText", { chat_id: msg.chat.id, message_id: msg.message_id, parse_mode: "HTML", disable_web_page_preview: true, ...view });

/* ---------------- views (text + inline keyboard) ---------------- */
export async function studentsView(env, page = 0) {
  const today = adventDay(new Date(), env.TIMEZONE || "Europe/Kyiv");
  const list = await db.listStudents(env.DB, today);
  if (!list.length) {
    return { text: "📋 <b>Élèves</b>\n\nAucun élève connecté pour l'instant.\nDans le calendrier, ils appuient sur « Se connecter à Telegram », puis sur « Démarrer » ici.", reply_markup: { inline_keyboard: [[{ text: "🔄 Actualiser", callback_data: "L:0" }]] } };
  }
  const pages = Math.ceil(list.length / PAGE);
  page = Math.max(0, Math.min(page, pages - 1));
  const rows = list.slice(page * PAGE, page * PAGE + PAGE).map(s => [{
    // ✅ = today's day is done (any level).
    text: `${today && s.today_done ? "✅ " : ""}${nameOf(s)} · ⭐${s.stars} · ${s.days}/24${s.letters ? " ✉️" : ""}`,
    callback_data: `S:${s.tg_id}:`,
  }]);
  const nav = [];
  if (page > 0) nav.push({ text: "◀️", callback_data: `L:${page - 1}` });
  nav.push({ text: "🔄", callback_data: `L:${page}` });
  if (page < pages - 1) nav.push({ text: "▶️", callback_data: `L:${page + 1}` });
  rows.push(nav);
  return {
    text: `📋 <b>Élèves</b> (${list.length})${pages > 1 ? ` · page ${page + 1}/${pages}` : ""}` +
      (today ? `\nJour ${today} : ✅ ${list.filter(s => s.today_done).length}` : "") +
      `\nTouchez un nom pour voir son calendrier.`,
    reply_markup: { inline_keyboard: rows },
  };
}

export async function calendarView(env, tgId, level) {
  const user = await db.userById(env.DB, tgId);
  if (!user) return null;
  const levels = await db.levelsOf(env.DB, tgId);
  if (!level) level = levels[0] || "a2b1";
  const days = Object.fromEntries((await db.calendar(env.DB, tgId, level)).map(r => [r.day, r]));
  const total = Object.values(days).reduce((a, r) => a + r.stars, 0);
  const rows = [];
  for (let r = 0; r < 6; r++) {
    rows.push([1, 2, 3, 4].map(c => {
      const d = r * 4 + c, x = days[d];
      return { text: x ? `${d} ⭐${x.stars}${x.letter ? "✉️" : ""}` : `${d} ·`, callback_data: `D:${tgId}:${level}:${d}` };
    }));
  }
  const bottom = levels.filter(l => l !== level).map(l => ({ text: `Niveau ${LEVELS[l]}`, callback_data: `S:${tgId}:${l}` }));
  bottom.push({ text: "📋 Élèves", callback_data: "L:0" });
  rows.push(bottom);
  return {
    text: `👤 <b>${esc(nameOf(user))}</b>${user.username ? ` (@${esc(user.username)})` : ""}\n` +
      `Niveau ${LEVELS[level]} · ⭐ ${total} / 72 · ${Object.keys(days).length} / 24 cases\n` +
      `✉️ = réponse écrite. Touchez un jour pour le détail.`,
    reply_markup: { inline_keyboard: rows },
  };
}

export async function dayView(env, tgId, level, day) {
  const user = await db.userById(env.DB, tgId);
  const rows = await db.dayResults(env.DB, tgId, level, day);
  if (!user || !rows.length) return null;
  const best = rows[0];
  let text = `👤 <b>${esc(nameOf(user))}</b> — Jour ${day} (Niveau ${LEVELS[level]})\n` +
    `${starBar(best.stars)} · ${best.errors ?? "?"} erreur${best.errors === 1 ? "" : "s"}${best.late ? " · en retard" : ""}\n` +
    `Terminé le ${esc(fmtDate(best.first_at, env))}${rows[0].last_at !== rows[0].first_at ? ` · dernière fois le ${esc(fmtDate(best.last_at, env))}` : ""}`;
  const letters = rows.filter(r => r.answers);
  for (const r of letters) {
    for (const a of JSON.parse(r.answers)) text += `\n\n✉️ <b>${esc(a.label || "Réponse")}</b>\n${esc(a.text)}`;
  }
  if (!letters.length) text += "\n\nPas de réponse écrite ce jour-là.";
  return {
    text: cut(text),
    reply_markup: { inline_keyboard: [[{ text: "⬅️ Calendrier", callback_data: `S:${tgId}:${level}` }, { text: "📋 Élèves", callback_data: "L:0" }]] },
  };
}

/* ---------------- notifications ---------------- */
export async function notifyLetters(env, code) {
  const user = await db.userByCode(env.DB, code);
  if (!user) return 0; // sent once the student links Telegram
  const pending = await db.pendingLetters(env.DB, code);
  for (const r of pending) {
    let text = `✉️ <b>${esc(nameOf(user))}</b> a envoyé une réponse — Jour ${r.day} (${LEVELS[r.level]})`;
    for (const a of JSON.parse(r.answers)) text += `\n\n<b>${esc(a.label || "Réponse")}</b>\n${esc(a.text)}`;
    const view = { text: cut(text), reply_markup: { inline_keyboard: [[{ text: "📅 Son calendrier", callback_data: `S:${user.tg_id}:${r.level}` }]] } };
    for (const t of await teachers(env)) await send(env, t, view);
    await db.markNotified(env.DB, r.code, r.level, r.day);
  }
  return pending.length;
}

/* ---------------- updates ---------------- */
export async function handleUpdate(env, u) {
  if (u.message?.text) return onMessage(env, u.message);
  if (u.callback_query) return onCallback(env, u.callback_query);
}

// Command menus: students see only /calendrier, the teacher also /eleves. Set once per worker
// instance (cheap, idempotent), so no manual setup step is needed after a deploy.
export const STUDENT_COMMANDS = [{ command: "calendrier", description: "Mon calendrier de l'Avent 🎄" }];
export const TEACHER_COMMANDS = [{ command: "eleves", description: "Liste des élèves" }, ...STUDENT_COMMANDS];
let menuSet = false;
const teacherMenus = new Set();
async function menus(env, chatId, teacher) {
  if (!menuSet) { menuSet = true; await tg(env, "setMyCommands", { commands: STUDENT_COMMANDS }); }
  if (teacher && !teacherMenus.has(chatId)) {
    teacherMenus.add(chatId);
    await tg(env, "setMyCommands", { commands: TEACHER_COMMANDS, scope: { type: "chat", chat_id: chatId } });
  }
}

async function onMessage(env, m) {
  const from = m.from, chat = m.chat.id;
  if (m.chat.type !== "private" || !from) return;
  const [cmd, arg] = m.text.trim().split(/\s+/, 2);
  await pinTeacher(env, from); // HACK, see hack-teacher-by-username.js
  const teacher = await isTeacher(env, from.id);
  await menus(env, chat, teacher);

  if (cmd === "/start" && arg && CODE_RE.test(arg)) {
    await db.linkCode(env.DB, arg, from);
    await send(env, chat, { text: `C'est bon, ${esc(from.first_name || "")} ! ✅\nTon calendrier de l'Avent est connecté. Tu peux retourner sur le site 🎄` });
    await notifyLetters(env, arg);
    if (teacher) await send(env, chat, await studentsView(env));
    return;
  }
  // Hidden: preview of today's daily reminder (day 1 before December), for checking the wording.
  if (cmd === "/rappel") {
    await sendTestReminder(env, chat, adventDay(new Date(), env.TIMEZONE) || 1, rosterLevel(env, from.username) ?? await db.levelOf(env.DB, from.id));
    return;
  }
  // A student presses Start in the bot (the teacher shares t.me/<bot>, optionally ?start=a2b1|b2c1):
  // link their personal code and send their own calendar link.
  if (!teacher || cmd === "/calendrier") {
    if (cmd === "/start" && Object.hasOwn(LEVELS, arg)) await db.setLevel(env.DB, from.id, arg);
    const code = await personalCode(env, from.id);
    await db.linkCode(env.DB, code, from);
    const level = rosterLevel(env, from.username) ?? await db.levelOf(env.DB, from.id);
    await send(env, chat, {
      text: `Bonjour, ${esc(from.first_name || "")} ! 🎄\nТвій календар 👉 <a href="${calendarLink(level, code)}">тиць</a>\n\n` +
        "<i>Це твоє особисте посилання: з ним календар пам’ятає твої зірочки на будь-якому пристрої.</i>\n\nЩодня будеш отримувати нагадування про нове завдання 😌",
      disable_web_page_preview: true,
    });
    return;
  }
  // The teacher: anything else opens the list of students.
  await send(env, chat, await studentsView(env));
}

async function onCallback(env, q) {
  const answer = (text, alert = false) => tg(env, "answerCallbackQuery", { callback_query_id: q.id, ...(text ? { text, show_alert: alert } : {}) });
  if (!(await isTeacher(env, q.from.id))) return answer("Accès réservé au professeur.", true);
  const [kind, a, b, c] = String(q.data || "").split(":");
  const msg = q.message;
  let view = null;
  if (kind === "L") view = await studentsView(env, Number(a) || 0);
  else if (kind === "S") {
    view = await calendarView(env, Number(a), Object.hasOwn(LEVELS, b) ? b : null);
    if (!view) return answer("Élève introuvable.");
  } else if (kind === "D") {
    if (!Object.hasOwn(LEVELS, b)) return answer();
    view = await dayView(env, Number(a), b, Number(c));
    if (!view) return answer(`Jour ${c} : pas encore fait.`);
  }
  if (view) {
    const r = msg ? await edit(env, msg, view) : await send(env, q.from.id, view);
    if (!r.ok && msg && /not modified/i.test(r.description || "")) return answer("À jour ✓");
  }
  return answer();
}
