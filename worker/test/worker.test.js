import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";
import { fakeD1 } from "./fake-d1.js";

const SECRET = "s3cret-s3cret-s3cret";
const TEACHER = 111, STUDENT = 222;
const CODE = "abcdefghijklmnop0123";
let env, sent;
const menuCalls = []; // setMyCommands, kept apart: the bot sets menus once per worker instance

beforeEach(() => {
  env = { DB: fakeD1(), BOT_TOKEN: "TEST", WEBHOOK_SECRET: SECRET, TEACHER_IDS: `${TEACHER}, 999`, ALLOWED_ORIGINS: "https://ovolovikk.github.io", BOT_USERNAME: "TestBot" };
  sent = [];
  globalThis.fetch = async (url, init) => {
    const method = String(url).split("/").pop();
    if (method === "setMyCommands") menuCalls.push({ method, body: JSON.parse(init.body) });
    else sent.push({ method, body: JSON.parse(init.body) });
    return new Response(JSON.stringify({ ok: true, result: method === "getMe" ? { username: "TestBot" } : {} }));
  };
});

const waits = [];
const ctx = { waitUntil: p => waits.push(p) };
const flush = () => Promise.all(waits.splice(0));
const call = (path, { method = "GET", body, headers = {} } = {}) =>
  worker.fetch(new Request("https://bot.example" + path, { method, headers: { "content-type": "application/json", ...headers }, body: body && JSON.stringify(body) }), env, ctx);
const result = (extra = {}) => call("/api/result", { method: "POST", body: { code: CODE, level: "a2b1", day: 1, stars: 3, errors: 0, late: false, ...extra }, headers: { Origin: "https://ovolovikk.github.io" } });
const update = u => call("/tg", { method: "POST", body: u, headers: { "X-Telegram-Bot-Api-Secret-Token": SECRET } });
const msg = (from, text) => ({ message: { text, from: { id: from, first_name: from === STUDENT ? "Dima" : "Prof", username: "u" + from }, chat: { id: from, type: "private" } } });
const cb = (from, data) => ({ callback_query: { id: "q1", data, from: { id: from }, message: { message_id: 5, chat: { id: from } } } });
const texts = () => sent.filter(s => s.body.text).map(s => s.body.text);
const buttons = m => (m.body.reply_markup?.inline_keyboard || []).flat().map(b => b.text);

test("result: valid saved with CORS for the site, invalid rejected", async () => {
  const r = await result();
  assert.equal(r.status, 200);
  assert.equal(r.headers.get("Access-Control-Allow-Origin"), "https://ovolovikk.github.io");
  assert.deepEqual(await r.json(), { ok: true, linked: false });
  for (const bad of [{ day: 25 }, { stars: 4 }, { level: "x" }, { code: "short" }, { answers: "nope" }, { answers: [{ text: "x".repeat(4001) }] }]) {
    assert.equal((await result(bad)).status, 400, JSON.stringify(bad).slice(0, 40));
  }
  const evil = await call("/api/result", { method: "POST", body: {}, headers: { Origin: "https://evil.example" } });
  assert.equal(evil.headers.get("Access-Control-Allow-Origin"), null);
});

test("result: keeps the best stars, replay keeps the letter", async () => {
  await result({ stars: 2, errors: 3, answers: [{ label: "Ma lettre", text: "Cher Père Noël" }] });
  await result({ stars: 3, errors: 0 });
  await result({ stars: 1, errors: 9 });
  const row = env.DB.sqlite.prepare("SELECT * FROM results").get();
  assert.equal(row.stars, 3); assert.equal(row.errors, 0);
  assert.match(row.answers, /Cher Père Noël/);
});

test("webhook rejects a wrong secret", async () => {
  const r = await call("/tg", { method: "POST", body: msg(STUDENT, "/start"), headers: { "X-Telegram-Bot-Api-Secret-Token": "nope" } });
  assert.equal(r.status, 403);
  assert.equal(sent.length, 0);
});

test("student links with /start <code>; status reports the profile name", async () => {
  await update(msg(STUDENT, `/start ${CODE}`));
  assert.match(texts()[0], /C'est bon, Dima/);
  const s = await (await call(`/api/status?code=${CODE}`)).json();
  assert.deepEqual(s, { linked: true, name: "Dima", bot: "TestBot", level: null, progress: {} });
});

test("a second device gets the student's level and best stars back", async () => {
  const PHONE = "phonephonephone012345";
  await result({ day: 1, stars: 2 });
  await result({ day: 2, stars: 3, level: "b2c1" });
  await update(msg(STUDENT, `/start ${CODE}`));
  await call(`/api/status?code=${CODE}&level=b2c1`); // laptop opened the teacher's B2–C1 link
  await call("/api/result", { method: "POST", body: { code: PHONE, level: "a2b1", day: 1, stars: 3, errors: 0, late: false } });
  assert.deepEqual(await (await call(`/api/status?code=${PHONE}`)).json(), { linked: false, name: null, bot: "TestBot" });
  await update(msg(STUDENT, `/start ${PHONE}`));
  const s = await (await call(`/api/status?code=${PHONE}`)).json();
  assert.equal(s.level, "b2c1");
  assert.deepEqual(s.progress, { a2b1: { 1: 3 }, b2c1: { 2: 3 } });
  await call(`/api/status?code=${PHONE}&level=nope`);
  assert.equal((await (await call(`/api/status?code=${CODE}`)).json()).level, "b2c1");
});

test("letter sent before linking reaches the teachers once, after /start", async () => {
  await result({ day: 5, answers: [{ label: "Lettre au Père Noël", text: "Je voudrais <un vélo>" }] });
  assert.equal(sent.length, 0);
  await update(msg(STUDENT, `/start ${CODE}`));
  const notes = sent.filter(s => /a envoyé une réponse/.test(s.body.text || ""));
  assert.deepEqual(notes.map(n => n.body.chat_id).sort(), ["111", "999"]);
  assert.match(notes[0].body.text, /Jour 5/);
  assert.match(notes[0].body.text, /&lt;un vélo&gt;/); // HTML-escaped
  sent = [];
  await result({ day: 5, stars: 3, answers: [{ label: "Lettre au Père Noël", text: "Je voudrais <un vélo>" }] });
  await flush();
  assert.equal(sent.length, 0, "same letter not re-sent");
  await result({ day: 5, answers: [{ label: "Lettre au Père Noël", text: "Nouvelle version" }] });
  await flush();
  assert.equal(sent.filter(s => /Nouvelle version/.test(s.body.text || "")).length, 2);
});

const unmark = b => b.replace(/^✅ /, "");

test("teacher: list → calendar → day detail; others are refused", async () => {
  await update(msg(STUDENT, `/start ${CODE}`));
  await result({ day: 1, stars: 3 });
  await result({ day: 5, stars: 2, errors: 2, late: true, answers: [{ label: "Lettre", text: "Bonjour" }] });
  await flush();
  sent = [];
  await update(msg(TEACHER, "/eleves"));
  assert.ok(buttons(sent[0]).map(unmark).includes("Dima · ⭐5 · 2/24 ✉️"), buttons(sent[0]).join(" | "));

  sent = [];
  await update(cb(TEACHER, `S:${STUDENT}:`));
  const cal = sent.find(s => s.method === "editMessageText");
  assert.match(cal.body.text, /⭐ 5 \/ 72 · 2 \/ 24 cases/);
  assert.ok(buttons(cal).includes("1 ⭐3") && buttons(cal).includes("5 ⭐2✉️") && buttons(cal).includes("2 ·"));

  sent = [];
  await update(cb(TEACHER, `D:${STUDENT}:a2b1:5`));
  const day = sent.find(s => s.method === "editMessageText");
  assert.match(day.body.text, /Jour 5/); assert.match(day.body.text, /en retard/); assert.match(day.body.text, /Bonjour/);

  sent = [];
  await update(cb(TEACHER, `D:${STUDENT}:a2b1:9`));
  assert.match(sent[0].body.text, /pas encore fait/);

  sent = [];
  await update(cb(STUDENT, "L:0"));
  assert.equal(sent[0].method, "answerCallbackQuery");
  assert.match(sent[0].body.text, /réservé au professeur/);
});

test("Start in the bot: personal link, same code every time, linked; ?start=level is kept", async () => {
  await update(msg(STUDENT, "/start b2c1"));
  const link = texts()[0].match(/href="([^"]+)">тиць/)[1];
  assert.match(link, /DecembCallendar\/advanced\/\?c=[A-Za-z0-9_-]{24}$/);
  const code = link.split("?c=")[1];
  const st = await (await call(`/api/status?code=${code}`)).json();
  assert.equal(st.linked, true);
  assert.equal(st.level, "b2c1");
  sent = [];
  await update(msg(STUDENT, "/start"));
  assert.equal(texts()[0].match(/\?c=([^"]+)/)[1], code, "same code on every Start");
  // A different Telegram id gets a different code.
  sent = [];
  await update(msg(TEACHER + 1, "/start"));
  assert.notEqual(texts()[0].match(/\?c=([^"]+)/)[1], code);
});

test("command menus: students get /calendrier only, the teacher also /eleves; any student message gets the link", async () => {
  await update(msg(STUDENT, "/eleves"));
  assert.match(texts()[0], /\?c=[A-Za-z0-9_-]{24}">тиць/);
  await update(msg(TEACHER, "/eleves"));
  const menus = menuCalls;
  const global = menus.find(s => !s.body.scope), mine = menus.find(s => s.body.scope?.chat_id === TEACHER);
  assert.deepEqual(global.body.commands.map(c => c.command), ["calendrier"]);
  assert.deepEqual(mine.body.commands.map(c => c.command), ["eleves", "calendrier"]);
  assert.ok(!menus.some(s => s.body.scope?.chat_id === STUDENT));
});

test("setup is protected by the secret", async () => {
  assert.equal((await call("/setup?key=nope", { method: "POST" })).status, 403);
  const r = await (await call(`/setup?key=${SECRET}`, { method: "POST" })).json();
  assert.deepEqual(r, { webhook: true, commands: true, bot: "TestBot" });
  assert.equal(sent.find(s => s.method === "setWebhook").body.url, "https://bot.example/tg");
});

test("daily reminder: each student once, own level link and title, teachers skipped", async () => {
  const base = globalThis.fetch;
  globalThis.fetch = async (url, init) => String(url).includes("/meta.json")
    ? new Response(JSON.stringify({ days: { 2: { title: String(url).includes("b2c1") ? "Paré pour le grand froid" : "Les vêtements d'hiver", emoji: "🧣" } } }))
    : base(url, init);
  env.CONTACT = "@prof";
  env.TIMEZONE = "Europe/Kyiv";
  const OTHER = 333, CODE2 = "zyxwvutsrqponmlk9876";
  await update(msg(STUDENT, `/start ${CODE}`));
  await update(msg(TEACHER, `/start ${CODE2.replace("z", "a")}`));
  await update({ message: { text: `/start ${CODE2}`, from: { id: OTHER, first_name: "Lena" }, chat: { id: OTHER, type: "private" } } });
  await call(`/api/status?code=${CODE2}&level=b2c1`);
  sent = [];
  const run = () => new Promise(r => worker.scheduled({ scheduledTime: Date.UTC(2026, 11, 2, 10, 0) }, env, { waitUntil: p => p.then(r) }));
  await run();
  const to = Object.fromEntries(sent.map(s => [s.body.chat_id, s.body.text]));
  assert.deepEqual(Object.keys(to).map(Number).sort(), [STUDENT, OTHER]);
  assert.match(to[STUDENT], /Jour 2 🎄/); // level unknown: no title
  assert.match(to[STUDENT], /href="https:\/\/ovolovikk.github.io\/DecembCallendar\/\?c=[A-Za-z0-9_-]{24}">тиць/); // no level known yet: plain link + personal code
  assert.match(to[OTHER], /Jour 2 : Paré pour le grand froid/);
  assert.match(to[OTHER], /<a href="[^"]*DecembCallendar\/advanced\/\?c=[^"]+">тиць<\/a>/);
  assert.match(to[OTHER], /пиши @prof/);
  sent = [];
  await run();
  assert.equal(sent.length, 0, "second run sends nothing");
  // Evening days: the 10:00 run skips, the 18:00 run sends.
  env.EVENING_DAYS = "4";
  const at = h => new Promise(r => { worker.scheduled({ scheduledTime: Date.UTC(2026, 11, 4, h, 0) }, env, { waitUntil: p => p.then(r) }); setTimeout(r, 50); });
  sent = [];
  await at(8);
  assert.equal(sent.length, 0, "day 4 is an evening day: nothing at 10:00 Kyiv");
  await at(16);
  assert.deepEqual(sent.map(s => s.body.chat_id).sort(), [STUDENT, OTHER].sort(), "sent at 18:00 Kyiv");
  sent = [];
  await at(16);
  assert.equal(sent.length, 0, "only once");
  delete env.EVENING_DAYS;
  // A normal day: nothing at 18:00 (already sent at 10:00).
  sent = [];
  await new Promise(r => { worker.scheduled({ scheduledTime: Date.UTC(2026, 11, 5, 16, 0) }, env, { waitUntil: p => p.then(r) }); setTimeout(r, 50); });
  assert.equal(sent.length, 0, "10:00 days do not send in the evening");
  // Outside 1–24 December nothing happens.
  await new Promise(r => { worker.scheduled({ scheduledTime: Date.UTC(2026, 11, 25, 10, 0) }, env, { waitUntil: p => p.then(r) }); setTimeout(r, 50); });
  assert.equal(sent.length, 0);
  globalThis.fetch = base;
});

test("/rappel previews the reminder to the sender", async () => {
  const base = globalThis.fetch;
  globalThis.fetch = async (url, init) => String(url).includes("/meta.json")
    ? new Response(JSON.stringify({ days: Object.fromEntries(Array.from({ length: 24 }, (_, i) => [i + 1, { title: "Titre", emoji: "❄️" }])) }))
    : base(url, init);
  await update(msg(STUDENT, "/rappel"));
  globalThis.fetch = base;
  assert.equal(sent.at(-1).body.chat_id, STUDENT);
  assert.match(sent.at(-1).body.text, /^<b>Jour \d+ : /);
  assert.match(sent.at(-1).body.text, /intermediate\//);
});

test("A2_STUDENTS roster: listed usernames are A2–B1, everyone else B2–C1", async () => {
  const base = globalThis.fetch;
  globalThis.fetch = async (url, init) => String(url).includes("/meta.json")
    ? new Response(JSON.stringify({ days: { 3: { title: String(url).includes("b2c1") ? "Marché B2" : "Marché A2", emoji: "🎪" } } }))
    : base(url, init);
  env.A2_STUDENTS = `@Nobody, @U${STUDENT}`; // case and @ don't matter
  const A = "rosterAAAAAAAAAAAAAAA", B = "rosterBBBBBBBBBBBBBBB", NOUSER = 444;
  await update(msg(STUDENT, `/start ${A}`));
  await update({ message: { text: `/start ${B}`, from: { id: NOUSER, first_name: "Ira" }, chat: { id: NOUSER, type: "private" } } });
  assert.equal((await (await call(`/api/status?code=${A}&level=b2c1`)).json()).level, "a2b1", "roster beats a wrong link");
  assert.equal((await (await call(`/api/status?code=${B}`)).json()).level, "b2c1");
  sent = [];
  await new Promise(r => worker.scheduled({ scheduledTime: Date.UTC(2026, 11, 3, 8, 0) }, env, { waitUntil: p => p.then(r) }));
  const to = Object.fromEntries(sent.map(s => [s.body.chat_id, s.body.text]));
  assert.match(to[STUDENT], /Marché A2[\s\S]*intermediate\//);
  assert.match(to[NOUSER], /Marché B2[\s\S]*advanced\//);
  delete env.A2_STUDENTS;
  globalThis.fetch = base;
});

test("teacher's list: most stars first, then by name", async () => {
  const A = "sortAAAAAAAAAAAAAAAA", Z = "sortZZZZZZZZZZZZZZZZ";
  await update({ message: { text: `/start ${A}`, from: { id: 501, first_name: "Anna" }, chat: { id: 501, type: "private" } } });
  await update({ message: { text: `/start ${Z}`, from: { id: 502, first_name: "Zoé" }, chat: { id: 502, type: "private" } } });
  const origin = { Origin: "https://ovolovikk.github.io" };
  await call("/api/result", { method: "POST", body: { code: Z, level: "a2b1", day: 1, stars: 2, errors: 2, late: false }, headers: origin });
  sent = [];
  await update(msg(TEACHER, "/eleves"));
  const names = buttons(sent.at(-1)).filter(b => /Anna|Zoé/.test(b));
  assert.deepEqual(names.map(b => unmark(b).split(" ")[0]), ["Zoé", "Anna"]);
});

test("teacher's list: ✅ for students who finished today's day", async t => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-12-05T12:00:00Z") });
  const A = "todayAAAAAAAAAAAAAAA", B = "todayBBBBBBBBBBBBBBB";
  await update({ message: { text: `/start ${A}`, from: { id: 601, first_name: "Alix" }, chat: { id: 601, type: "private" } } });
  await update({ message: { text: `/start ${B}`, from: { id: 602, first_name: "Basile" }, chat: { id: 602, type: "private" } } });
  const origin = { Origin: "https://ovolovikk.github.io" };
  await call("/api/result", { method: "POST", body: { code: A, level: "b2c1", day: 5, stars: 3, errors: 0, late: false }, headers: origin });
  await call("/api/result", { method: "POST", body: { code: B, level: "a2b1", day: 4, stars: 3, errors: 0, late: false }, headers: origin });
  sent = [];
  await update(msg(TEACHER, "/eleves"));
  const b = buttons(sent.at(-1));
  assert.ok(b.some(x => x.startsWith("✅ Alix")), b.join(" | "));
  assert.ok(b.some(x => x.startsWith("Basile")), b.join(" | "));
  assert.match(sent.at(-1).body.text, /Jour 5 : ✅ 1$/m);
});

test("day 6 reminder: the teacher's own text, the calendar link inside it", async () => {
  const { reminderText } = await import("../src/remind.js");
  const t = reminderText({ CONTACT: "@prof" }, 6, "a2b1", { title: "Saint-Nicolas", emoji: "🍊" }, "abc");
  assert.match(t, /^<b>Jour 6 : Saint-Nicolas 🎉<\/b>\n\nЯ вітаю вас зі святом!/);
  assert.match(t, /шостий 🎁 у <a href="[^"]*intermediate\/\?c=abc">календарі<\/a>, щоб/);
  assert.doesNotMatch(t, /тиць/);
  assert.match(t, /пиши @prof/);
});
