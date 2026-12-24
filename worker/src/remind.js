// Daily reminder at 10:00 (Kyiv; see SPECIAL for one-off P.S. lines): "Jour N : <title>", the student's own level link, who to ask.
// Cron runs every 10 minutes from 10:00 to 10:50; each run sends to at most BATCH students who
// haven't had today's reminder yet, so the free plan's subrequest limit is never hit.
import { LEVELS } from "./validate.js";
import { tg, esc } from "./bot.js";
import { rosterLevel } from "./roster.js";

import { SITE, personalCode, ensureCode, calendarLink } from "./personal.js";
const BATCH = 40;

// One-off lines for single days (only in that day's reminder):
// ps = P.S. at the end; head = own title line; body = own text instead of "Відкривай календар",
// {calendar} = the link, its text is linkText (default "календарі"); noContact drops the "Якщо будуть питання" line;
// noLuck drops the closing "Bonne chance 🎄" (when the text already says it);
// off = no reminder at all that day; hour = send at that Kyiv hour (10, 16 or 18, see the cron) instead.
export const SPECIAL = {
  3: { ps: "P.S. Ти можеш перепроходити минулі дні, щоб отримати більше зірочок ⭐" },
  6: {
    head: "Jour 6 : Saint-Nicolas 🎉",
    body: "Я вітаю вас зі святом! Сподіваюся, ви були чемними цього року і вже отримали свої подарунки 🥹 " +
      "Святий Миколай також приходить до французів у східних регіонах!\n\n" +
      "Відкривайте шостий 🎁 у {calendar}, щоб дізнатися більше про цю французьку традицію та порівняти її з українською 🤭",
  },
  11: {
    head: "Jour 11 : Les cadeaux 🎁",
    body: "Вже майже половина нашого календарику позаду, а це означає, що до Noël лишилося менше двох тижнів 🥹 " +
      "Саме час готувати подарунки, можливо саме в сьогоднішній {calendar} ти знайдеш ідеї ;)",
    linkText: "скриньці",
    noContact: true,
    ps: "P.S. А ще ти можеш подарувати своїм рідним сертифікат на урок з французької 🇫🇷 Пиши @missvolovik ❤️",
  },
  12: {
    hour: 16, // the day went live in the afternoon
    head: "Jour 12 : Les idiomes de l'hiver",
    body: "Сподіваюся, що ви класно виспалися в цю суботу, і вже готові відкривати нову {calendar} ! 🤭\n\n" +
      "А я тим часом перевіряю ваші відповіді про подарунки, скоро повернуся із фідбеком ❤️\n\n" +
      "Нагадую, що попередні дні можна також пройти або перепройти 🤫",
    linkText: "комірочку",
  },
  23: {
    head: "Jour 23 : Es-tu prêt(e) pour Noël ?",
    body: "Не можу повірити, що це вже передостанній день нашого адвенту!\n\n" +
      "Перевіримо сьогодні, наскільки ви готові до святкування Різдва 🥹\n\n" +
      "{calendar}",
    linkText: "Не пропустіть!",
  },
  24: {
    head: "Jour 24 : Mon décembre, mon hiver 🎅",
    body: "{calendar} Bonne chance !\n\n" +
      "Хочу подякувати всім, хто підтримав цей проєкт і був поруч увесь цей грудень. " +
      "Дякую, що відкривали дверцята, вчили нові слова, пробували, помилялися й пробували знову.\n\n" +
      "Також буду рада отримати ваш фідбек в особистих @missvolovik ❤️\n\n" +
      "Merci d’avoir été là. Joyeuses fêtes et à très bientôt ! ✨",
    linkText: "Остання комірочка!",
    noContact: true,
    noLuck: true,
  },
};

/** Advent day (1–24) for this instant in the teacher's time zone, or null outside 1–24 December. */
export function adventDay(now, tz = "Europe/Kyiv") {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: tz, month: "numeric", day: "numeric" })
    .formatToParts(now).map(x => [x.type, x.value]));
  return Number(p.month) === 12 && Number(p.day) <= 24 ? Number(p.day) : null;
}

async function dayInfo(level, day) {
  try {
    const r = await fetch(`${SITE}content/${level}/meta.json`, { cf: { cacheTtl: 300 } });
    const d = (await r.json()).days?.[day];
    if (d?.title) return d;
  } catch { /* site unreachable: plain "Jour N" */ }
  return null;
}

export function reminderText(env, day, level, info, code) {
  const link = calendarLink(level, code);
  const sp = SPECIAL[day] || {};
  const head = sp.head || (info ? `Jour ${day} : ${info.title} ${info.emoji || ""}`.trim() : `Jour ${day} 🎄`);
  const contact = String(env.CONTACT || "").replace(/^@/, "");
  const body = sp.body
    ? `\n\n${esc(sp.body).replace("{calendar}", `<a href="${link}">${esc(sp.linkText || "календарі")}</a>`)}`
    : `\nВідкривай календар 👉 <a href="${link}">тиць</a>`;
  return `<b>${esc(head)}</b>${body}` +
    (contact && !sp.noContact ? `\n\nЯкщо будуть питання — пиши @${esc(contact)} ✍🏻` : "") +
    (sp.noLuck ? "" : "\n\nBonne chance 🎄") +
    (sp.ps ? `\n\n${esc(sp.ps)}` : "");
}

/** Students (not teachers) still to remind today, with their level. */
async function pending(env, day, teacherIds) {
  const { results } = await env.DB.prepare(
    `SELECT u.tg_id, u.username,
       COALESCE((SELECT level FROM prefs p WHERE p.tg_id = u.tg_id),
                (SELECT r.level FROM results r JOIN students s ON s.code = r.code WHERE s.tg_id = u.tg_id ORDER BY r.last_at DESC LIMIT 1)) AS level
     FROM users u
     WHERE EXISTS (SELECT 1 FROM students s WHERE s.tg_id = u.tg_id)
       AND NOT EXISTS (SELECT 1 FROM reminders m WHERE m.tg_id = u.tg_id AND m.day = ?1)
     ORDER BY u.tg_id`
  ).bind(day).all();
  return results.filter(r => !teacherIds.includes(String(r.tg_id))).slice(0, BATCH)
    .map(r => ({ ...r, level: rosterLevel(env, r.username) ?? r.level }));
}

export async function sendReminders(env, day, teacherIds) {
  if (SPECIAL[day]?.off) return { day, off: true };
  const todo = await pending(env, day, teacherIds);
  const infos = {};
  let ok = 0;
  for (const s of todo) {
    const lv = Object.hasOwn(LEVELS, s.level) ? s.level : null;
    if (lv && !(lv in infos)) infos[lv] = await dayInfo(lv, day);
    const code = await personalCode(env, s.tg_id);
    await ensureCode(env.DB, code, s.tg_id);
    // Recorded first: a blocked bot or a Telegram error must not make us retry every 10 minutes.
    await env.DB.prepare(`INSERT OR IGNORE INTO reminders (tg_id, day, sent_at) VALUES (?1, ?2, ?3)`)
      .bind(s.tg_id, day, new Date().toISOString()).run();
    const r = await tg(env, "sendMessage", { chat_id: s.tg_id, parse_mode: "HTML", disable_web_page_preview: true, text: reminderText(env, day, lv, lv ? infos[lv] : null, code) });
    if (r.ok) ok++;
  }
  return { day, tried: todo.length, sent: ok };
}

/** Test send to one chat, nothing recorded. */
export async function sendTestReminder(env, chatId, day, level) {
  const lv = Object.hasOwn(LEVELS, level) ? level : "a2b1";
  const code = await personalCode(env, chatId);
  await ensureCode(env.DB, code, chatId);
  return tg(env, "sendMessage", { chat_id: chatId, parse_mode: "HTML", disable_web_page_preview: true, text: reminderText(env, day, lv, await dayInfo(lv, day), code) });
}
