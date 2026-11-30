// HACK (костыль) test: see src/hack-teacher-by-username.js. Delete together with the hack.
import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";
import { fakeD1 } from "./fake-d1.js";

test("teacher by username: pinned to the id on first message, a later impostor is refused", async () => {
  const env = { DB: fakeD1(), BOT_TOKEN: "T", WEBHOOK_SECRET: "s3cret-s3cret-s3cret", TEACHER_IDS: "", TEACHER_USERNAMES: "@MissProf" };
  let sent = [];
  globalThis.fetch = async (url, init) => { const method = String(url).split("/").pop(); if (method !== "setMyCommands") sent.push({ method, body: JSON.parse(init.body) }); return new Response('{"ok":true,"result":{}}'); };
  const update = u => worker.fetch(new Request("https://bot.example/tg", { method: "POST", headers: { "X-Telegram-Bot-Api-Secret-Token": env.WEBHOOK_SECRET }, body: JSON.stringify(u) }), env, { waitUntil() {} });
  const msg = (id, username, text) => ({ message: { text, from: { id, first_name: "X", username }, chat: { id, type: "private" } } });

  await update(msg(333, "missprof", "/start"));
  assert.match(sent[0].body.text, /Élèves/, "real teacher gets the menu");
  sent = [];
  await update(msg(444, "missprof", "/eleves"));
  assert.match(sent[0].body.text, /тиць/, "same username, other account: treated as a student");
  assert.doesNotMatch(sent[0].body.text, /Élèves/);
  sent = [];
  await update({ callback_query: { id: "q", data: "L:0", from: { id: 333 }, message: { message_id: 1, chat: { id: 333 } } } });
  assert.ok(sent.some(s => s.method === "editMessageText"), "pinned teacher can browse");
});
