// Cloudflare Worker: receives results from the calendar site and runs the Telegram bot webhook.
import { validateResult, CODE_RE, LEVELS } from "./validate.js";
import { saveResult, userByCode, setLevel, levelOf, progressOf } from "./db.js";
import { handleUpdate, notifyLetters, nameOf, tg, teachers, STUDENT_COMMANDS } from "./bot.js";
import { adventDay, sendReminders, sendTestReminder, SPECIAL } from "./remind.js";
import { rosterLevel } from "./roster.js";

const MAX_BODY = 32 * 1024;

function corsHeaders(env, req) {
  const origin = req.headers.get("Origin");
  if (!origin) return {};
  const allowed = String(env.ALLOWED_ORIGINS || "").split(",").map(s => s.trim()).filter(Boolean);
  const ok = allowed.includes(origin) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
  return ok ? {
    "Access-Control-Allow-Origin": origin, Vary: "Origin",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "content-type", "Access-Control-Max-Age": "86400",
  } : {};
}
const json = (data, status, headers) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json", ...headers } });

function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let x = 0;
  for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return x === 0;
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    const cors = corsHeaders(env, req);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });

    try {
      if (url.pathname === "/api/result" && req.method === "POST") {
        const raw = await req.text();
        if (raw.length > MAX_BODY) return json({ error: "too_large" }, 413, cors);
        let body; try { body = JSON.parse(raw); } catch { return json({ error: "json" }, 400, cors); }
        const r = validateResult(body);
        if (typeof r === "string") return json({ error: r }, 400, cors);
        await saveResult(env.DB, r);
        const user = await userByCode(env.DB, r.code);
        if (user && r.answers) ctx.waitUntil(notifyLetters(env, r.code));
        return json({ ok: true, linked: !!user }, 200, cors);
      }

      if (url.pathname === "/api/status" && req.method === "GET") {
        const code = url.searchParams.get("code") || "";
        if (!CODE_RE.test(code)) return json({ error: "code" }, 400, cors);
        const user = await userByCode(env.DB, code);
        const bot = env.BOT_USERNAME || null;
        if (!user) return json({ linked: false, name: null, bot }, 200, cors);
        // The site sends ?level= only when it came from the teacher's link; a new device gets it back.
        const lv = url.searchParams.get("level");
        if (Object.hasOwn(LEVELS, lv)) await setLevel(env.DB, user.tg_id, lv);
        const [saved, progress] = await Promise.all([levelOf(env.DB, user.tg_id), progressOf(env.DB, user.tg_id)]);
        const level = rosterLevel(env, user.username) ?? saved;
        return json({ linked: true, name: nameOf(user), bot, level, progress }, 200, cors);
      }

      if (url.pathname === "/tg" && req.method === "POST") {
        if (!safeEqual(req.headers.get("X-Telegram-Bot-Api-Secret-Token") || "", env.WEBHOOK_SECRET || "")) {
          return new Response("forbidden", { status: 403 });
        }
        const update = await req.json().catch(() => null);
        if (update) {
          try { await handleUpdate(env, update); }
          catch (e) { console.log("update failed", e?.stack || e); } // 200 anyway: Telegram would retry forever
        }
        return new Response("ok");
      }

      // One-time setup, protected by the webhook secret: registers the webhook and the command menu.
      if (url.pathname === "/setup" && req.method === "POST") {
        if (!safeEqual(url.searchParams.get("key") || "", env.WEBHOOK_SECRET || "")) return new Response("forbidden", { status: 403 });
        const hook = await tg(env, "setWebhook", {
          url: `${url.origin}/tg`, secret_token: env.WEBHOOK_SECRET,
          allowed_updates: ["message", "callback_query"], drop_pending_updates: true,
        });
        const cmds = await tg(env, "setMyCommands", { commands: STUDENT_COMMANDS });
        const me = await tg(env, "getMe", {});
        return json({ webhook: hook.ok, commands: cmds.ok, bot: me.result?.username }, 200);
      }

      // Test a reminder: POST /remind?key=<WEBHOOK_SECRET>&to=<chat id>&day=1&level=a2b1 (nothing recorded).
      if (url.pathname === "/remind" && req.method === "POST") {
        if (!safeEqual(url.searchParams.get("key") || "", env.WEBHOOK_SECRET || "")) return new Response("forbidden", { status: 403 });
        const to = Number(url.searchParams.get("to")), day = Number(url.searchParams.get("day") || 1);
        if (!Number.isInteger(to) || !(day >= 1 && day <= 24)) return json({ error: "params" }, 400);
        const r = await sendTestReminder(env, to, day, url.searchParams.get("level"));
        return json({ ok: r.ok }, 200);
      }

      if (url.pathname === "/" ) return new Response("Calendrier de l'Avent · bot ✓");
      return new Response("not found", { status: 404, headers: cors });
    } catch (e) {
      console.log("error", e?.stack || e);
      return json({ error: "server" }, 500, cors);
    }
  },

  // Cron (wrangler.toml): daily reminders to students, 1–24 December at 10:00 Kyiv time,
  // or at 18:00 on the days listed in EVENING_DAYS, or at SPECIAL[day].hour (the cron runs at 10, 16 and 18).
  async scheduled(event, env, ctx) {
    const now = new Date(event.scheduledTime);
    const day = adventDay(now, env.TIMEZONE);
    if (!day) return;
    const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: env.TIMEZONE || "Europe/Kyiv", hour: "numeric", hourCycle: "h23" }).format(now));
    const evening = String(env.EVENING_DAYS || "").split(",").map(s => s.trim()).includes(String(day));
    const at = SPECIAL[day]?.hour;
    if (at != null ? hour !== at : evening ? hour < 17 : hour >= 15) return;
    ctx.waitUntil(teachers(env).then(t => sendReminders(env, day, t)).then(r => console.log("reminders", JSON.stringify(r))));
  },
};
