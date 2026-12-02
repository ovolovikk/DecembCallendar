// Telegram link + result sending, with the bot API mocked.
import { test, expect } from "@playwright/test";

const API = "https://api.test";
async function withBot(page, { linked = false, level = null, progress = {} } = {}) {
  const posts = [], statusLevels = [];
  let isLinked = linked;
  await page.route("**/js/config.js", r => r.fulfill({ contentType: "text/javascript", body: `export const API = "${API}"; export const BOT = "TestBot";` }));
  await page.route(`${API}/**`, async r => {
    const req = r.request();
    const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type" };
    if (req.method() === "OPTIONS") return r.fulfill({ status: 204, headers: cors });
    if (req.url().includes("/api/status")) {
      statusLevels.push(new URL(req.url()).searchParams.get("level"));
      return r.fulfill({ headers: cors, json: isLinked ? { linked: true, name: "Dima", level, progress } : { linked: false, name: null } });
    }
    if (req.url().includes("/api/result")) { posts.push(req.postDataJSON()); return r.fulfill({ headers: cors, json: { ok: true, linked: isLinked } }); }
    return r.fulfill({ status: 404 });
  });
  return { posts, statusLevels, link: () => { isLinked = true; } };
}

test("not linked: Telegram button opens the bot with this browser's code", async ({ page }) => {
  await withBot(page);
  await page.goto("/?date=2026-12-02");
  const a = page.locator("#tg-btn");
  await expect(a).toBeVisible();
  await expect(a).toHaveAttribute("href", /^https:\/\/t\.me\/TestBot\?start=[A-Za-z0-9_-]{24}$/);
  const code = await page.evaluate(() => localStorage.getItem("avent-code"));
  await expect(a).toHaveAttribute("href", `https://t.me/TestBot?start=${code}`);
});

test("finished day is sent to the bot; queued results go out once online", async ({ page }) => {
  const bot = await withBot(page);
  await page.goto("/?date=2026-12-01");
  // Pretend two days finished while the bot was unreachable.
  await page.evaluate(() => localStorage.setItem("avent-a2b1-v1", JSON.stringify({
    done: { 1: 3 }, opened: {}, vocab: {},
    outbox: [{ level: "a2b1", day: 1, stars: 3, errors: 0, late: false, at: "x" }],
  })));
  await page.reload();
  await expect.poll(() => bot.posts.length).toBe(1);
  const code = await page.evaluate(() => localStorage.getItem("avent-code"));
  expect(bot.posts[0]).toMatchObject({ code, level: "a2b1", day: 1, stars: 3, errors: 0, late: false });
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("avent-a2b1-v1")).outbox.length)).toBe(0);
});

test("after linking, the button shows the Telegram name", async ({ page }) => {
  const bot = await withBot(page);
  await page.goto("/?date=2026-12-01");
  await expect(page.locator("#tg-btn")).toContainText("Se connecter");
  bot.link();
  await page.reload();
  await expect(page.locator("#tg-btn")).toHaveText("Telegram · Dima");
});

test("teacher mode never sends anything", async ({ page }) => {
  const bot = await withBot(page);
  await page.goto("/?teacher=1");
  await expect(page.locator("#tg-btn")).toBeHidden();
  await page.waitForTimeout(500);
  expect(bot.posts.length).toBe(0);
});

test("teacher link level is reported to the bot; plain address does not send one", async ({ page }) => {
  const bot = await withBot(page, { linked: true, level: "b2c1" });
  await page.goto("/advanced/");
  await expect.poll(() => bot.statusLevels[0]).toBe("b2c1");
  await page.goto("/");
  await expect.poll(() => bot.statusLevels.length).toBeGreaterThan(1);
  expect(bot.statusLevels.at(-1)).toBeNull();
});

test("new device: after linking, the level and stars from the bot come back", async ({ page }) => {
  await withBot(page, { linked: true, level: "b2c1", progress: { b2c1: { 1: 3, 2: 2 }, a2b1: { 5: 1 } } });
  await page.goto("/?date=2026-12-03");
  await expect(page.locator("#level-label")).toContainText("Niveau B2–C1");
  await expect(page.locator('.door[data-day="1"]')).toHaveClass(/done/);
  await expect(page.locator('.door[data-day="2"]')).toHaveClass(/done/);
  await expect(page.locator("#star-n")).toHaveText("5");
  await expect(page.locator("#reset-zone")).toBeHidden();
});

test("not linked: a day first asks to connect Telegram; linking or skipping starts the day", async ({ page }) => {
  const bot = await withBot(page);
  await page.goto("/?date=2026-12-02");
  await expect(page.locator("#tg-btn")).toContainText("Se connecter");
  await page.locator('.door[data-day="1"]').click();
  await expect(page.locator(".link-gate")).toBeVisible();
  const code = await page.evaluate(() => localStorage.getItem("avent-code"));
  await expect(page.locator(".lg-go")).toHaveAttribute("href", `https://t.me/TestBot?start=${code}`);
  // Student presses Start in the bot: the window notices and the day begins.
  const [tab] = await Promise.all([page.context().waitForEvent("page"), page.locator(".lg-go").click()]);
  await tab.close();
  bot.link();
  await expect(page.locator(".link-gate")).toHaveCount(0, { timeout: 8000 });
  await expect(page.locator("#body .intro")).toBeVisible();
  // Once linked, the window never comes back.
  await page.locator("#close").click();
  await page.locator('.door[data-day="2"]').click();
  await expect(page.locator("#body .intro")).toBeVisible();
  await expect(page.locator(".link-gate")).toHaveCount(0);
});

test("not linked: 'Jouer sans envoyer' plays the day anyway", async ({ page }) => {
  await withBot(page);
  await page.goto("/?date=2026-12-02");
  await expect(page.locator("#tg-btn")).toContainText("Se connecter");
  await page.locator('.door[data-day="1"]').click();
  await page.getByRole("button", { name: "Jouer sans envoyer à ma prof" }).click();
  await expect(page.locator("#body .intro")).toBeVisible();
});
