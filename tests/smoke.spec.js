// Plays days 1–4 end to end like a student, on desktop (mouse), Android (touch) and iPhone (WebKit, taps).
import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";

const load = (lvl, d) => JSON.parse(readFileSync(new URL(`../content/${lvl}/day-${String(d).padStart(2, "0")}.json`, import.meta.url)));
const date = d => `2026-12-${String(d).padStart(2, "0")}`;

let errors;
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on("pageerror", e => errors.push(String(e)));
  page.on("console", m => { if (m.type() === "error" && !/youtube|favicon|Button failed to load/i.test(m.text())) errors.push(m.text()); });
  await page.route(/youtube/, r => r.fulfill({ status: 200, contentType: "text/html", body: "<html><body>video</body></html>" }));
  // Never talk to the real bot from tests.
  await page.route("**/js/config.js", r => r.fulfill({ contentType: "text/javascript", body: 'export const API = ""; export const BOT = "";' }));
});
test.afterEach(() => { expect(errors, "console errors").toEqual([]); });

/* ---------- input helpers ---------- */
const mode = () => {
  const p = test.info().project.name;
  return p === "desktop" ? "mouse" : p === "android" ? "touch" : "tap";
};
async function press(loc) {
  await loc.scrollIntoViewIfNeeded();
  if (!test.info().project.use.hasTouch) return loc.click();
  // Emulated WebKit sometimes never finishes a tap right after a scroll (CI only); a click is the same event for the page.
  await loc.tap({ timeout: 10000 }).catch(e => { if (/Timeout/.test(e.message)) return loc.click(); throw e; });
}
const center = b => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 });
async function inView(page, loc) {
  const b = await loc.boundingBox(); const v = page.viewportSize();
  // The task header is sticky: anything under it is not really reachable by a finger.
  const head = await page.locator(".sheet-head").boundingBox().catch(() => null);
  const top = head ? head.y + head.height : 0;
  return b && b.y >= top && b.y + b.height <= v.height && b.x >= 0 && b.x + b.width <= v.width;
}
/** Drag src onto dst with the project's input; falls back to tap-tap if both aren't on screen. */
async function dragTo(page, src, dst) {
  const m = mode();
  if (m !== "tap") {
    await dst.scrollIntoViewIfNeeded();
    if (!(await inView(page, src))) await src.scrollIntoViewIfNeeded();
  }
  if (m === "tap" || !(await inView(page, src)) || !(await inView(page, dst))) {
    if (process.env.DRAGLOG) console.log(`[drag] ${test.info().project.name}: fallback tap`);
    await press(src); await press(dst); return "tap";
  }
  const a = center(await src.boundingBox()), b = center(await dst.boundingBox());
  if (m === "mouse") {
    await page.mouse.move(a.x, a.y); await page.mouse.down();
    for (let i = 1; i <= 12; i++) await page.mouse.move(a.x + (b.x - a.x) * i / 12, a.y + (b.y - a.y) * i / 12);
    await page.mouse.up();
  } else await touchPath(page, a, b);
  if (process.env.DRAGLOG) console.log(`[drag] ${test.info().project.name}: ${m}`);
  return m;
}
const cdpSessions = new WeakMap();
async function cdpFor(page) {
  if (!cdpSessions.has(page)) cdpSessions.set(page, await page.context().newCDPSession(page));
  return cdpSessions.get(page);
}
async function touchPath(page, a, b, steps = 12) {
  const cdp = await cdpFor(page);
  const pt = p => [{ x: p.x, y: p.y, id: 1 }];
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: pt(a) });
  for (let i = 1; i <= steps; i++) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: pt({ x: a.x + (b.x - a.x) * i / steps, y: a.y + (b.y - a.y) * i / steps }) });
  }
  // Settle the finger on the target before lifting, like a real drop. Releasing at full speed
  // starts an Android fling, and the next tap then only stops it (no click) — on CI that broke taps.
  for (let k = 0; k < 4; k++) {
    await page.waitForTimeout(40);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: pt(b) });
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}
async function noHorizontalScroll(page) {
  const o = await page.evaluate(() => {
    const s = document.getElementById("sheet");
    return { doc: document.documentElement.scrollWidth - innerWidth, sheet: s && !document.getElementById("modal").hidden ? s.scrollWidth - s.clientWidth : 0 };
  });
  expect(o.doc, "page wider than screen").toBeLessThanOrEqual(1);
  expect(o.sheet, "task wider than screen").toBeLessThanOrEqual(1);
}
const btn = (page, name) => page.locator("#body").getByRole("button", { name, exact: true });

/* ---------- one player per template ---------- */
const play = {
  async flip(page, a) {
    for (let i = 0; i < a.cards.length; i++) {
      await expect(page.locator("#fc")).toContainText(`${i + 1} / ${a.cards.length}`);
      await press(page.locator("#card"));
      await press(btn(page, "Je connais"));
    }
  },
  async memory(page, a) {
    await expect(page.locator(".tile")).toHaveCount(2 * Math.min(a.count || 6, a.pairs.length));
    if (a.pairs.some(p => p.icon)) {
      // Drawn pictures have no text: pair the tiles by their pair number.
      const ids = await page.locator(".tile").evaluateAll(ts => ts.map(t => t.dataset.pair));
      for (const id of new Set(ids)) {
        await press(page.locator(`.tile[data-pair="${id}"]`).first());
        await press(page.locator(`.tile[data-pair="${id}"]`).last());
        await expect(page.locator(`.tile[data-pair="${id}"]`).first()).toHaveClass(/ok/);
      }
      return;
    }
    const map = Object.fromEntries(a.pairs.map(p => [p.word, p.image]));
    const texts = await page.locator(".tile .face.back").allTextContents();
    for (let i = 0; i < texts.length; i++) {
      if (!(texts[i] in map)) continue;
      const j = texts.indexOf(map[texts[i]]);
      await press(page.locator(".tile").nth(i));
      await press(page.locator(".tile").nth(j));
      await expect(page.locator(".tile").nth(i)).toHaveClass(/ok/);
    }
  },
  async drag(page, a) {
    for (const [k, p] of a.pairs.entries()) {
      const chip = page.locator(`.tray .chip[data-k="${k}"]`);
      const zone = page.locator(`.zone[data-k="${k}"]`);
      await dragTo(page, chip, zone);
      await expect(page.locator(".zone.filled .slot", { hasText: p.text }).first()).toBeVisible();
    }
    await press(btn(page, "Continuer"));
  },
  async quiz(page, a) {
    for (let i = 0; i < a.questions.length; i++) {
      await expect(page.locator(".intro .k").first()).toContainText(`${i + 1} / ${a.questions.length}`);
      // Mixed questions: find the one on screen by its text.
      const shown = a.mix ? (await page.locator(".q-text").textContent()).trim() : "";
      const q = a.mix ? a.questions.find(x => x.text.replace("{gap}", "…") === shown) : a.questions[i];
      await noHorizontalScroll(page);
      await press(page.locator(".opt", { has: page.getByText(q.answer, { exact: true }) }));
      await press(btn(page, i === a.questions.length - 1 ? "Continuer" : "Question suivante"));
    }
  },
  async poll(page) {
    await press(page.locator(".pick button").first());
    await press(btn(page, "Continuer"));
  },
  async points(page, a) {
    const pts = page.locator(".pt");
    if (a.learn === false) {
      // Riddles: read the clue, touch the decoration it describes.
      for (let k = 0; k < a.questions.length; k++) {
        const clue = await page.locator(".ask .riddle").textContent();
        const idx = a.points.findIndex(p => p.word === a.questions.find(q => q.text === clue).word);
        await press(pts.nth(idx));
        await expect(pts.nth(idx)).toHaveClass(/found/);
        if (k < a.questions.length - 1) await expect(page.locator(".ask .riddle")).not.toHaveText(clue);
      }
      await press(btn(page, "Continuer"));
      return;
    }
    for (let i = 0; i < a.points.length; i++) await press(pts.nth(i));
    await press(btn(page, "Je suis prêt(e) !"));
    for (let k = 0; k < a.points.length; k++) {
      const w = await page.locator(".ask strong").textContent();
      const idx = a.points.findIndex(p => p.word === w);
      await press(pts.nth(idx));
      await expect(pts.nth(idx)).toHaveClass(/found/);
      if (k < a.points.length - 1) await expect(page.locator(".ask strong")).not.toHaveText(w);
    }
    await press(btn(page, "Continuer"));
  },
  // Tree: free mode first (one drag), then every instruction done right.
  async sapin(page, a) {
    const st = k => page.locator(`.sap-tray .sticker[data-key="${k}"]`);
    await dragTo(page, st("noeud"), page.locator('.sap-hook[data-hook="h2"]'));
    await expect(page.locator('.sap-hook[data-hook="h2"]')).toHaveClass(/full/);
    await press(btn(page, a.freeDone || "Passer aux consignes"));
    await expect(page.locator(".sap-hook.full")).toHaveCount(0);
    const FIT = { gauche: ["m1", "b1", "b2", "h1"], droite: ["h3", "m3", "b4", "b5"], centre: ["h2", "m2", "b3"], haut: ["h1", "h2", "h3"], milieu: ["m1", "m2", "m3"], bas: ["b1", "b2", "b3", "b4", "b5"] };
    const free = ["b1", "b2", "b3", "b4", "b5", "m2", "h1", "h2", "h3", "m1", "m3"];
    for (const [i, r] of a.rounds.entries()) {
      const key = r.item + (r.color ? ":" + r.color : "");
      if (["top", "foot", "around"].includes(r.at)) await press(st(key));
      else {
        const spots = (FIT[r.at] || free).filter(h => free.includes(h)).slice(0, r.count || 1);
        for (const h of spots) {
          free.splice(free.indexOf(h), 1);
          await press(st(key));
          await press(page.locator(`.sap-hook[data-hook="${h}"]`));
          await expect(page.locator(`.sap-hook[data-hook="${h}"]`)).toHaveClass(/full/);
        }
      }
      await press(btn(page, "Vérifier"));
      await expect(page.locator(".fb").first()).toContainText("Bravo");
      await press(btn(page, i === a.rounds.length - 1 ? "Continuer" : "Consigne suivante"));
    }
  },
  // Living room: one free placement (unless "free": false), then every instruction done with the exact number, in the first spots of its zone.
  async salon(page, a) {
    if (a.free !== false) {
      await press(page.locator('.sal .sticker[data-key="boule"]'));
      await press(page.locator('.sal-slot[data-slot="mur-0"]'));
      await expect(page.locator('.sal-slot[data-slot="mur-0"]')).toHaveClass(/full/);
      await press(btn(page, "Passer aux consignes"));
    }
    for (const [i, r] of a.rounds.entries()) {
      const slots = page.locator(r.zones.map(z => `.sal-slot[data-zone="${z}"]`).join(", "));
      for (let k = 0; k < (r.count || r.atLeast || 1); k++) {
        await press(page.locator(`.sal .sticker[data-key="${r.item}"]`));
        await press(slots.nth(k));
        await expect(slots.nth(k)).toHaveClass(/full/);
      }
      await press(btn(page, "Vérifier"));
      await expect(page.locator(".fb").first()).toContainText("Bravo");
      await press(btn(page, i === a.rounds.length - 1 ? "Continuer" : "Consigne suivante"));
    }
  },
  async decor(page, a) {
    for (let r = 0; r < a.rounds.length; r++) {
      for (const q of a.rounds[r].require) {
        if (q.color) await press(page.locator(`.sw[data-c="${q.color}"]`));
        await dragTo(page, page.locator(`.sticker[data-piece="${q.piece}"]`), page.locator(".decor .scene-wrap"));
        await expect(page.locator(`.sticker[data-piece="${q.piece}"]`)).toHaveClass(/on/);
      }
      await press(btn(page, "Vérifier"));
      await expect(page.locator(".fb").first()).toContainText("Bravo");
      await press(btn(page, r === a.rounds.length - 1 ? "Continuer" : "Mission suivante"));
    }
  },
  // Moving flakes never settle, so tap them with a dispatched click; teacher mode then reveals the rest.
  async catch(page, a) {
    await press(btn(page, "C'est parti !"));
    const heard = page.locator(".flake").filter({ hasText: new RegExp(a.words.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")) }).first();
    await heard.dispatchEvent("click", {}, { timeout: 15000 });
    await expect(page.locator(".sky-bag .chip")).toHaveCount(1);
    await press(btn(page, "Voir les mots"));
    await expect(page.locator(".sky-bag .chip")).toHaveCount(a.words.length);
    await expect(page.locator(".sky-no .chip")).toHaveCount(a.distractors.length);
    await press(btn(page, "Continuer"));
  },
  async video(page, a) {
    if (a.src) await expect(page.locator(".video video")).toHaveAttribute("src", new RegExp(a.src.replace(/\./g, "\\.") + "$"));
    else await expect(page.locator(".video iframe")).toHaveAttribute("src", /youtube-nocookie\.com\/embed\//);
    await press(btn(page, "J'ai regardé la vidéo"));
  },
  async swipe(page, a) {
    for (let i = 0; i < a.cards.length; i++) {
      await expect(page.locator("#sc")).toHaveText(`${i + 1} / ${a.cards.length}`);
      // Cards come in random order: find this one by its text.
      const shown = (await page.locator(".scard").first().textContent()) || "";
      const right = a.cards.find(c => shown.includes(c.text)).answer;
      const card = page.locator(".scard");
      const m = mode();
      if (m === "tap") await press(page.locator(right ? "#br" : "#bl"));
      else {
        const c = center(await card.boundingBox()), to = { x: c.x + (right ? 160 : -160), y: c.y };
        if (m === "mouse") {
          await page.mouse.move(c.x, c.y); await page.mouse.down();
          for (let s = 1; s <= 10; s++) await page.mouse.move(c.x + (to.x - c.x) * s / 10, c.y);
          await page.mouse.up();
        } else await touchPath(page, c, to);
      }
      await expect(page.locator(".fb").first()).toContainText("✓");
    }
    await press(btn(page, "Continuer"));
  },
  // Map: each flag in order, every clickable word opened, then back to the map.
  async voyage(page, a) {
    for (const [i, st] of a.stops.entries()) {
      if (i + 1 < a.stops.length && !page.url().includes("teacher=1")) await expect(page.locator(`.vpin[data-stop="${a.stops[i + 1].id}"]`)).toBeDisabled();
      await press(page.locator(`.vpin[data-stop="${st.id}"]`));
      const words = page.locator(".voyage-text .wd");
      await expect(words.first()).toBeVisible({ timeout: 5000 });
      const n = await words.count();
      for (let k = 0; k < n; k++) {
        await press(words.nth(k));
        await expect(page.locator(".wcard")).toBeVisible();
        await press(page.locator(".wcard .wcard-tr"));
        await expect(page.locator(".wcard .wcard-ua")).toBeVisible();
        await press(page.locator(".wcard-x"));
        await expect(page.locator(".wcard")).toHaveCount(0);
        await expect(words.nth(k)).toHaveClass(/seen/);
      }
      await press(btn(page, st.next || "J'ai lu le texte"));
    }
    await press(btn(page, a.button || "Continuer"));
  },
  // Three-way swipe: right / left / down, or the three buttons; cards found by their text.
  async compare(page, a) {
    const dirOf = id => Object.keys(a.choices).find(d => a.choices[d].id === id);
    for (let i = 0; i < a.cards.length; i++) {
      await expect(page.locator("#sc")).toHaveText(`${i + 1} / ${a.cards.length}`);
      const shown = (await page.locator(".cmp-card").first().textContent()) || "";
      const dir = dirOf(a.cards.find(c => shown.includes(c.text)).answer);
      const m = mode();
      if (m === "tap") await press(page.locator(`.cmp-b[data-dir="${dir}"]`));
      else {
        const card = page.locator(".cmp-card");
        await card.scrollIntoViewIfNeeded();
        const c = center(await card.boundingBox());
        const to = { x: c.x + (dir === "right" ? 160 : dir === "left" ? -160 : 0), y: c.y + (dir === "down" ? 140 : 0) };
        if (m === "mouse") {
          await page.mouse.move(c.x, c.y); await page.mouse.down();
          for (let s = 1; s <= 10; s++) await page.mouse.move(c.x + (to.x - c.x) * s / 10, c.y + (to.y - c.y) * s / 10);
          await page.mouse.up();
        } else await touchPath(page, c, to);
      }
      await expect(page.locator("#cfb")).toContainText("✓");
      await press(page.locator("#cnext"));
    }
    await expect(page.locator(".cmp-score")).toHaveText(`${a.cards.length} / ${a.cards.length}`);
    await press(btn(page, "Continuer"));
  },
  // Song: round 1 listen, round 2 fill every gap (select or type), then the notes.
  async song(page, a) {
    await press(btn(page, "Je suis prêt(e) !"));
    for (const [i, g] of a.gaps.entries()) {
      if (a.mode === "type") {
        const inp = page.getByRole("textbox", { name: `Mot ${i + 1}`, exact: true });
        await inp.fill(i % 2 ? g.word.toUpperCase() : g.word);
        await inp.press("Enter");
      } else await page.getByRole("combobox", { name: `Mot ${i + 1}`, exact: true }).selectOption(g.word);
      await expect(page.locator("#gc")).toHaveText(`${i + 1} / ${a.gaps.length}`);
    }
    await expect(page.locator(".song-note")).toHaveCount(a.gaps.filter(g => g.note).length);
    await press(btn(page, "Continuer"));
  },
  async opinions(page, a) {
    for (const [i, it] of a.items.entries()) {
      const row = page.locator(`.op-row[data-id="${it.id}"]`);
      await press(row.locator(".op-c").nth(i % a.choices.length));
      if (a.reasons) await press(row.locator(".op-r").first());
    }
    if (a.top) await expect(page.locator(".op-sum li").first()).toBeVisible();
    await press(btn(page, a.button || "Continuer"));
  },
  async sentence(page, a) {
    for (const [i, s] of a.sentences.entries()) {
      await buildIt(page, s.blocks);
      await press(btn(page, i === a.sentences.length - 1 ? "Continuer" : "Phrase suivante"));
    }
  },
  async pourqui(page, a) {
    for (const [i, p] of a.profiles.entries()) {
      const g = a.gifts[i % a.gifts.length];
      await press(page.locator(`.pq-g[data-g="${g.id}"]`));
      await expect(page.locator(".pq-note")).not.toBeEmpty();
      await press(btn(page, "J'offre ce cadeau"));
      await buildIt(page, [p.who, "j'offre", g.text, "parce que", "c'est", g.adj + "."]);
      await press(btn(page, i === a.profiles.length - 1 ? "Ma carte de Noël" : "Personne suivante"));
    }
    await expect(page.locator(".pq-card li")).toHaveCount(a.profiles.length);
    await press(btn(page, "Continuer"));
  },
  // Ambiance: album = the first words of the bank (found by text) under each photo, then the album; phrase = just continue.
  async ambiance(page, a) {
    if (a.mode === "phrase") {
      await expect(page.locator(".amb-sent select").first()).toBeVisible();
      await expect(page.locator(".amb-out")).not.toBeEmpty();
      await press(btn(page, "Continuer"));
      return;
    }
    for (let i = 0; i < a.photos.length; i++) {
      for (const w of a.words.slice(i, i + 2)) {
        await press(page.locator(".amb-bank .chip", { hasText: new RegExp(`^${w.fr}$`) }));
        await press(btn(page, a.addLabel || "Ajouter à la photo"));
      }
      await expect(page.locator(".amb-in .chip")).toHaveCount(2);
      await press(btn(page, i === a.photos.length - 1 ? "Voir mon album" : "Photo suivante"));
    }
    await expect(page.locator(".amb-album figure")).toHaveCount(a.photos.length);
    await press(btn(page, "Continuer"));
  },
  // Sudoku: one wrong symbol checked, then every empty cell filled from the solution.
  async sudoku(page, a) {
    const empty = [];
    a.grid.forEach((r, i) => [...r].forEach((ch, j) => { if (!/\d/.test(ch)) empty.push([i, j]); }));
    const sym = n => page.locator(`.sdk-s[data-n="${n}"]`);
    const cell = ([r, c]) => page.locator(`.sdk-c[data-r="${r}"][data-c="${c}"]`);
    const [r0, c0] = empty[0], right = Number(a.solution[r0][c0]);
    await press(cell(empty[0])); await press(sym(right === 1 ? 2 : 1));
    await press(btn(page, "Vérifier"));
    await expect(cell(empty[0])).toHaveClass(/bad/);
    for (const [r, c] of empty) { await press(cell([r, c])); await press(sym(Number(a.solution[r][c]))); }
    await expect(page.locator(".fb").first()).toContainText("Bravo");
    await press(btn(page, "Continuer"));
  },
  async write(page, a) {
    await page.locator(".wr-ta").fill("Un cadeau pratique est utile. Mais un cadeau touchant et original, c'est mieux.");
    await expect(page.locator(".wr-words .chip.on").first()).toBeVisible();
    await press(btn(page, "J'ai fini"));
  },
  async highlight(page) {
    const t = page.locator(".w[data-t]");
    const n = await t.count();
    for (let i = 0; i < n; i++) await press(t.nth(i));
    await press(btn(page, "Continuer"));
  },
  async sort(page, a) {
    const items = [];
    if (a.one) for (let i = 0; i < a.items.length; i++) {
      const name = (await page.locator(".tray .chip").first().getAttribute("aria-label")) || (await page.locator(".tray .chip").first().innerText()).trim();
      const it = a.items.find(x => name.endsWith(x.text));
      const chip = page.locator(".tray").getByRole("button", { name: it.text, exact: true });
      await dragTo(page, chip, page.locator(`.basket[data-b="${it.basket}"]`));
      await expect(chip).toHaveCount(0);
      items.push(it);
    }
    for (const it of a.one ? [] : a.items) {
      const chip = page.locator(".tray").getByRole("button", { name: it.text, exact: true });
      const label = a.baskets.find(b => b.id === it.basket).label;
      await dragTo(page, chip, page.locator(`.basket[data-b="${it.basket}"]`));
      await expect(chip).toHaveCount(0);
      void label;
    }
    if (a.feedback === "end") await press(btn(page, "Vérifier"));
    await press(btn(page, "Continuer"));
  },
  async tree(page) {
    while (await page.locator(".choice").count()) await press(page.locator(".choice").first());
    await expect(page.locator(".profile h3")).toBeVisible();
    await press(btn(page, "Voir tous les profils"));
    await expect(page.locator(".tp-card:not(.off)")).toHaveCount(1);
    await press(btn(page, "Continuer"));
  },
  async crossword(page, a) {
    await press(page.locator(".cw-c").first());
    await page.keyboard.press("Z");
    await press(btn(page, "Vérifier"));
    await expect(page.locator(".cw-c.bad")).toHaveCount(1);
    for (const w of a.words) {
      await press(page.locator(".cw-clue", { hasText: w.clue }));
      for (const ch of w.answer) await page.keyboard.press(ch);
    }
    await expect(page.locator(".cw-bravo")).toBeVisible();
    await press(btn(page, "Continuer"));
  },
  async menu(page, a) {
    if (a.mode === "budget") {
      const pick = n => press(page.locator(".mn-dish", { hasText: n }).first());
      for (const n of ["le foie gras", "la dinde aux marrons", "la bûche de Noël"]) await pick(n);
      await press(btn(page, "Valider mon menu"));
      await expect(page.locator("#err")).toContainText("Il manque une boisson.");
      for (const n of ["le champagne", "les haricots verts"]) await pick(n);
      await expect(page.locator("#left")).toHaveText("Il te reste : 18 €");
      await press(btn(page, "Valider mon menu"));
      await expect(page.locator(".mn-card")).toContainText("Total : 82 €");
    } else if (a.mode === "contraintes") {
      for (const s of a.scenarios) {
        for (const n of s.solution) await press(page.locator(`.mn-dish[data-n="${n}"]`));
        await press(btn(page, "Vérifier"));
        await expect(page.locator(".fb.good")).toBeVisible();
        await press(btn(page, "Continuer"));
      }
      return;
    } else await expect(page.locator(".mn-card")).toContainText(a.lines[0].label);
    await press(btn(page, "Continuer"));
  },
  async lettre(page, a) {
    const pick = t => press(t.includes("{e}")
      ? page.locator(".lt-pick", { hasText: t.replace(/\{e\}.*/, "") }).first()
      : page.locator(".lt-pick").filter({ has: page.getByText(t, { exact: true }) }));
    const h = a.hello[0], tone = o => !h.tone || o.tone === h.tone;
    await pick(h.fr);
    await press(page.locator(".lt-name", { hasText: a.names[0].name }));
    await press(btn(page, "Suivant →"));
    await pick(a.behave.find(tone).fr);
    await press(btn(page, "Suivant →"));
    await pick(a.wishes.find(tone).fr);
    await pick(a.gifts[0].word); await pick(a.gifts[1].word);
    await expect(page.locator("#ltsheet")).toContainText(`${a.gifts[0].word} et ${a.gifts[1].word}`);
    await press(btn(page, "Suivant →"));
    await pick(a.thanks.find(tone).fr); await pick(a.byes.find(tone).fr);
    await press(btn(page, "Suivant →"));
    await expect(page.locator("#ltsheet .sign")).toHaveText(a.names[0].name);
    await press(btn(page, "Envoyer"));
    await expect(page.locator(".lt-done")).toContainText("Ta lettre est partie", { timeout: 15000 });
    await press(btn(page, "Continuer"));
  },
  async read(page, a) {
    await expect(page.locator(a.words ? ".read-text .wd" : ".read-text strong").first()).toBeVisible();
    if (a.words) await expect(page.locator(".read-text .wd")).toHaveCount(a.words.length);
    await press(btn(page, a.button || "J'ai lu le texte"));
  },
  async hiver(page, a) {
    const pick = async its => { for (const it of its) await press(page.locator(".hv-tile", { has: page.getByText(it.text, { exact: true }) })); };
    if (a.mode === "portes") {
      await pick([a.items[2], a.items[8], a.items[19]]);
      await expect(page.locator(".hv-tile.lit")).toHaveCount(3);
      await pick([a.items[4]]); // a fourth choice is refused
      await expect(page.locator(".hv-tile.lit")).toHaveCount(3);
      await press(btn(page, "Continuer"));
      for (let i = 0; i < 3; i++) {
        await expect(page.locator(".intro .k")).toContainText(`${i + 1} / 3`);
        await press(page.locator(".opt", { hasText: a.reasons[i].text }));
        await press(btn(page, "Suivant"));
      }
    } else if (a.mode === "decembre") {
      await expect(btn(page, "Continuer")).toBeDisabled();
      for (const [k, r] of a.rows.entries()) await press(page.locator(".hv-grid").nth(k).locator(".hv-tile", { has: page.getByText(r.options[k].text, { exact: true }) }));
      await press(btn(page, "Continuer"));
    } else if (a.mode === "retour") {
      for (let i = 0; i < a.items.length; i++) {
        await expect(page.locator(".intro .k")).toContainText(`${i + 1} / ${a.items.length}`);
        const q = await page.locator(".hv-q").textContent();
        const it = a.items.find(x => x.text.replace("___", "…") === q);
        if (i === 0) await press(page.locator(`.opt[data-o="${it.bad[0]}"]`)); // the second try still counts
        await press(page.locator(`.opt[data-o="${it.good}"]`));
        await press(btn(page, i === a.items.length - 1 ? "Continuer" : "Suivant"));
      }
    } else if (a.mode === "plans") {
      const its = [a.items[0], a.items[3], a.items[6]];
      await pick(its);
      await press(btn(page, "Continuer"));
      for (const [i, it] of its.entries()) { await buildIt(page, it.blocks); await press(btn(page, i === 2 ? "Voir ma carte" : "Plan suivant")); }
    } else {
      await expect(page.locator(".hv-days li")).toHaveCount(3);
      await expect(page.locator("#mot-box")).toBeHidden();
      await page.locator("#mot").fill("la fe");
      await press(page.locator(".hv-key", { hasText: "é" }));
      await expect(page.locator("#mot")).toHaveValue("la feé");
      await page.locator("#mot").fill("<b>l’été</b>");
      await press(btn(page, "Ajouter à ma carte"));
      await expect(page.locator("#mot-out")).toHaveText("<B>L’ÉTÉ</B>");
      await expect(page.locator("#mot-out b")).toHaveCount(0);
      await press(btn(page, "Terminer ma carte"));
      await expect(page.locator("#end h3")).toHaveText(a.bravo);
      await expect(page.locator(".hv-tot")).toContainText("cases ouvertes 1 / 24");
      await expect(page.locator(".hv-tot")).toContainText("3 / 72");
      await press(btn(page, "Continuer"));
    }
  },
  async pret(page, a) {
    if (a.mode === "faire") {
      for (let i = 0; i < a.items.length; i++) {
        await expect(page.locator(".pr .counter")).toHaveText(`${i + 1} / ${a.items.length}`);
        if (i === 0 && mode() !== "tap") {
          // The first card is swiped, the others use the button.
          const c = center(await page.locator(".pr-card").boundingBox());
          if (mode() === "mouse") {
            await page.mouse.move(c.x, c.y); await page.mouse.down();
            for (let s = 1; s <= 10; s++) await page.mouse.move(c.x + 16 * s, c.y);
            await page.mouse.up();
          } else await touchPath(page, c, { x: c.x + 150, y: c.y });
        } else {
          await press(btn(page, "C'est fait ! →"));
          if (i === 1) await expect(page.locator(".pr-card.lit .pr-img")).toHaveCSS("opacity", "1");
        }
      }
    } else if (a.mode === "paniers") {
      for (let i = 0; i < a.items.length; i++) {
        await expect(page.locator(".pr .counter")).toHaveText(`${i + 1} / ${a.items.length}`);
        const word = await page.locator(".pr-item b").textContent();
        const it = a.items.find(x => x.text === word), bin = b => page.locator(`.pr-bin[data-b="${b}"]`);
        // One mistake still gives the point; the first card is dragged.
        if (i === 1) await press(bin(a.baskets.find(b => b.id !== it.basket).id));
        if (i === 0) await dragTo(page, page.locator(".pr-item"), bin(it.basket)); else await press(bin(it.basket));
      }
      await expect(page.locator(".pr-mini.lit")).toHaveCount(a.items.length);
      await press(btn(page, "Continuer"));
    } else if (a.mode === "situations") {
      for (let i = 0; i < a.items.length; i++) {
        const q = await page.locator(".pr-sit .q-text").textContent();
        await press(page.locator(`.opt[data-o="${a.items.find(x => x.text === q).options[0].t}"]`));
        await expect(page.locator(".pr-sit")).toHaveClass(/lit/);
        await press(btn(page, i === a.items.length - 1 ? "Voir mon résultat" : "Suivant"));
      }
    } else {
      await expect(page.locator(".pr-pct")).toHaveText("100 %");
      await expect(page.locator(".pr-res h3")).toHaveText(a.profiles.at(-1).name);
      await press(btn(page, "Continuer"));
    }
  },
  async order(page, a) {
    if (a.youtube) await expect(page.locator(".video iframe")).toHaveAttribute("src", /youtube-nocookie\.com\/embed\//);
    for (const t of a.items.flat()) await press(page.locator(".tray").getByRole("button", { name: t, exact: true }));
    await press(btn(page, "Vérifier"));
    await expect(page.locator(".ord-slot.ok")).toHaveCount(a.items.flat().length);
    await press(btn(page, "Continuer"));
  },
  async gaps(page, a) {
    const answers = a.lines.flatMap(l => [...l.text.matchAll(/\{([^}|]+)\|/g)].map(m => m[1].trim()));
    for (const [i, ans] of answers.entries()) {
      if (i < (a.skip || 0)) continue;
      await expect(page.locator("#gc")).toHaveText(`${i + 1} / ${answers.length}`);
      await press(page.locator(".gap-opts").getByRole("button", { name: ans, exact: true }));
    }
    await press(btn(page, "Continuer"));
  },
};

async function buildIt(page, blocks) {
  for (const b of blocks) await press(page.locator(".bld-tray").getByRole("button", { name: b, exact: true }).first());
  await press(btn(page, "Vérifier"));
  await expect(page.locator(".bld-line.ok")).toBeVisible();
}
async function openDay(page, d) {
  await press(page.locator(`.door[data-day="${d}"]`));
  await expect(page.locator("#modal")).toBeVisible();
}
async function playDay(page, d, level = "a2b1") {
  const data = load(level, d);
  await openDay(page, d);
  for (const [i, a] of data.activities.entries()) {
    await expect(page.locator(".steps i.done")).toHaveCount(i);
    await expect(page.locator(".steps i.on")).toHaveCount(1);
    await expect(page.locator("#body > *").first()).toBeVisible();
    await noHorizontalScroll(page);
    await play[a.type](page, a);
  }
  await expect(page.locator(".bravo h3")).toHaveText("Bravo !");
}

/* ---------- tests ---------- */
test("box: past days open, future days locked", async ({ page }) => {
  await page.goto(`/?date=${date(2)}`);
  await expect(page.locator("#level-label")).toContainText("Niveau A2–B1");
  await expect(page.locator('.door[data-day="1"]')).toHaveClass(/available/);
  await expect(page.locator('.door[data-day="2"]')).toHaveClass(/today/);
  await expect(page.locator('.door[data-day="3"]')).toHaveClass(/locked/);
  await noHorizontalScroll(page);
  await press(page.locator('.door[data-day="3"]'));
  await expect(page.locator("#toast")).toContainText("Patience ! Cette case s'ouvre le 3 décembre.");
  await expect(page.locator("#modal")).toBeHidden();
});

for (const d of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24]) {
  test(`day ${d}: full play on time gives 3★ and is saved`, async ({ page }) => {
    test.setTimeout(180_000); // a whole day on emulated WebKit in CI can take ~1.5 min
    await page.goto(`/?date=${date(d)}&preview=1`);
    await playDay(page, d);
    await expect(page.locator(".big-stars")).toHaveAttribute("aria-label", "3 étoiles sur 3");
    await press(btn(page, "Retour au calendrier"));
    await expect(page.locator(`.door[data-day="${d}"]`)).toHaveClass(/done/);
    await expect(page.locator("#star-n")).toHaveText("3");
    await page.reload();
    await expect(page.locator(`.door[data-day="${d}"]`)).toHaveClass(/done/);
    await press(page.locator("#carnet-btn"));
    await expect(page.locator(".carnet .vw button")).toHaveCount(load("a2b1", d).vocab.length);
  });
}

test("late completion is capped at 2★", async ({ page }) => {
  test.setTimeout(180_000); // a long day on emulated WebKit in CI
  await page.goto(`/?date=${date(6)}`);
  await playDay(page, 4);
  await expect(page.locator(".big-stars")).toHaveAttribute("aria-label", "2 étoiles sur 3");
  await expect(page.locator(".bravo")).toContainText("2 ★ maximum");
});

test("mistakes cost stars and unlock 'Voir la solution' after 2", async ({ page }) => {
  test.setTimeout(180_000); // a long day on emulated WebKit in CI
  await page.goto(`/?date=${date(4)}`);
  await openDay(page, 4);
  const sol = btn(page, "Voir la solution");
  await expect(sol).toBeHidden();
  const wrong = () => page.locator(".gap-opts .chip:not(:disabled)").filter({ hasNotText: /^Excusez-moi$/ }).first();
  await press(wrong());
  await expect(sol).toBeHidden();
  await press(wrong());
  await expect(sol).toBeVisible();
  await press(sol);
  await expect(page.locator(".gap.shown")).toHaveCount(1);
  // Finish the dialogue without mistakes, then the other steps.
  const data = load("a2b1", 4);
  await play.gaps(page, { ...data.activities[0], skip: 1 });
  await play.sort(page, data.activities[1]);
  await play.drag(page, data.activities[2]);
  // Stars follow the share right on the first try: 80 %+ → 3, 60 %+ → 2, else 1.
  const [right, total] = (await page.locator(".bravo .score").textContent()).match(/\d+/g).map(Number);
  expect(right).toBeLessThan(total);
  const stars = right / total >= 0.8 ? 3 : right / total >= 0.6 ? 2 : 1;
  await expect(page.locator(".big-stars")).toHaveAttribute("aria-label", `${stars} étoiles sur 3`);
});

test("teacher mode: everything open, solution always visible, nothing saved", async ({ page }) => {
  await page.goto("/?teacher=1&date=2026-11-20");
  await expect(page.locator(".door.locked")).toHaveCount(0);
  await expect(page.locator("#today-line")).toContainText("Mode professeur");
  await openDay(page, 4);
  await expect(btn(page, "Voir la solution")).toBeVisible();
  await press(btn(page, "Voir la solution"));
  await expect(page.locator(".gap.shown")).toHaveCount(1);
  expect(await page.evaluate(() => Object.keys(localStorage).length)).toBe(0);
});

test("reset clears progress after confirmation", async ({ page }) => {
  await page.goto(`/?date=${date(1)}`);
  await page.evaluate(() => localStorage.setItem("avent-a2b1-v1", JSON.stringify({ done: { 1: 3 }, opened: {}, vocab: {}, outbox: [] })));
  await page.reload();
  await expect(page.locator("#count-n")).toHaveText("1");
  await press(page.getByRole("button", { name: "Recommencer" }));
  await press(page.getByRole("button", { name: "Oui, recommencer" }));
  await expect(page.locator("#count-n")).toHaveText("0");
  await expect(page.locator('.door[data-day="1"]')).toHaveClass(/available/);
});

test("the level from the first link is remembered", async ({ page }) => {
  await page.goto("/advanced/");
  await expect(page.locator("#level-label")).toContainText("Niveau B2–C1");
  await expect(page.locator(".door")).toHaveCount(24);
  await page.goto("/");
  await expect(page.locator("#level-label")).toContainText("Niveau B2–C1");
  await page.goto("/intermediate");
  await expect(page.locator("#level-label")).toContainText("Niveau A2–B1");
  await page.goto("/");
  await expect(page.locator("#level-label")).toContainText("Niveau A2–B1");
});

for (const d of [1, 2, 3, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24]) {
  test(`b2c1 day ${d}: full play gives 3★`, async ({ page }) => {
    test.setTimeout(180_000); // a whole day on emulated WebKit in CI can take ~1.5 min
    // Day 5 is the same content as A2 day 5, which already runs on iPhone; on CI WebKit a second long run starves the other tests.
    test.skip(d === 5 && test.info().project.name === "iphone", "same content as A2 day 5");
    await page.goto(`/advanced/?date=${date(d)}&preview=1`);
    await expect(page.locator("#level-label")).toContainText("Niveau B2–C1");
    await playDay(page, d, "b2c1");
    await expect(page.locator(".big-stars")).toHaveAttribute("aria-label", "3 étoiles sur 3");
  });
}

test("day 24 card: the word can be changed, goes to the carnet and is never sent", async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto(`/?date=${date(24)}`);
  const data = load("a2b1", 24);
  await openDay(page, 24);
  for (const a of data.activities.slice(0, -1)) await play.hiver(page, a);
  const add = async w => { await page.locator("#mot").fill(w); await press(btn(page, "Ajouter à ma carte")); };
  await add("la joie");
  await press(btn(page, "Ajouter au carnet"));
  await press(btn(page, "Terminer ma carte"));
  await add("la neige");
  await press(btn(page, "Revoir mon Carnet"));
  const words = page.locator(".carnet .vw button");
  await expect(words).toHaveCount(data.vocab.length + 1);
  await expect(words.last()).toHaveText("la neige");
  const prog = await page.evaluate(() => JSON.parse(localStorage.getItem("avent-a2b1-v1")));
  expect(prog.done[24]).toBe(3);
  expect(JSON.stringify(prog.outbox)).not.toContain("neige");
});

test("b2c1 day 4: catch the words, then the quiz with replay and two scores", async ({ page }) => {
  await page.goto(`/advanced/?teacher=1&date=${date(4)}`);
  await playDay(page, 4, "b2c1");
  await expect(page.locator(".cats")).toContainText("Compréhension : 7 / 7");
  await expect(page.locator(".cats")).toContainText("Lexique : 3 / 3");
});

test("day 5 tree: wrong number of balls, then the solution after two tries", async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto(`/?date=${date(5)}`);
  await openDay(page, 5);
  // Play the steps before the tree, as a student would.
  const acts = load("a2b1", 5).activities, at = acts.findIndex(x => x.type === "sapin");
  for (const [i, x] of acts.slice(0, at).entries()) {
    await expect(page.locator(".steps i.done")).toHaveCount(i);
    await play[x.type](page, x);
  }
  await expect(page.locator(".steps i.done")).toHaveCount(at);
  await press(btn(page, "Passer aux consignes"));
  await press(page.locator('.sap-tray .sticker[data-key="etoile"]'));
  await press(btn(page, "Vérifier"));
  await press(btn(page, "Consigne suivante"));
  await press(page.locator('.sap-tray .sticker[data-key="boule:rouge"]'));
  await press(page.locator('.sap-hook[data-hook="b1"]'));
  await press(btn(page, "Vérifier"));
  await expect(page.locator(".fb").first()).toContainText("il en faut 3");
  await press(btn(page, "Vérifier"));
  await press(btn(page, "Voir la solution"));
  await expect(page.locator('.sapin [data-kind="boule"][data-color="rouge"]')).toHaveCount(3);
});

test("day 6 compare: one try per card, mistakes listed, keys → ← ↓ work", async ({ page }) => {
  test.skip(test.info().project.name !== "desktop", "keyboard");
  const a = load("a2b1", 6).activities[1];
  await page.goto(`/?teacher=1&date=${date(6)}`);
  await openDay(page, 6);
  await press(btn(page, "Compare les deux pays"));
  const key = { right: "ArrowRight", left: "ArrowLeft", down: "ArrowDown" };
  for (let i = 0; i < a.cards.length; i++) {
    const shown = (await page.locator(".cmp-card").first().textContent()) || "";
    const ans = a.cards.find(c => shown.includes(c.text)).answer;
    const right = Object.keys(a.choices).find(d => a.choices[d].id === ans);
    const wrong = Object.keys(a.choices).find(d => a.choices[d].id !== ans);
    await page.keyboard.press(key[i === 0 ? wrong : right]);
    await expect(page.locator(".cmp-card")).toHaveClass(i === 0 ? /ko/ : /ok/);
    await page.keyboard.press(key.left); // ignored once answered
    await press(page.locator("#cnext"));
  }
  await expect(page.locator(".cmp-score")).toHaveText(`${a.cards.length - 1} / ${a.cards.length}`);
  await expect(page.locator(".cmp-miss li")).toHaveCount(1);
  await press(btn(page, "Continuer"));
  await expect(page.locator(".big-stars")).toHaveAttribute("aria-label", "3 étoiles sur 3"); // 7/8 ≥ 80 %
});

test("b2c1 day without content says Bientôt", async ({ page }) => {
  // Every day has content now, so take day 12 out of the served meta.json.
  await page.route("**/content/b2c1/meta.json*", async r => {
    const res = await r.fetch(), meta = await res.json();
    await r.fulfill({ response: res, json: { ...meta, available: meta.available.filter(d => d !== 12) } });
  });
  await page.goto(`/?level=b2c1&date=${date(12)}`);
  await openDay(page, 12);
  await expect(page.locator("#body")).toContainText("Bientôt");
});

test("all 24 done shows the final screen", async ({ page }) => {
  await page.goto(`/?date=${date(24)}`);
  await page.evaluate(() => {
    const done = {}; for (let d = 1; d <= 24; d++) done[d] = 3;
    localStorage.setItem("avent-a2b1-v1", JSON.stringify({ done, opened: {}, vocab: {}, outbox: [] }));
  });
  await page.reload();
  await expect(page.locator("#final")).toBeVisible();
  await expect(page.locator("#star-n")).toHaveText("72");
});

test("snowman: clothes already on keep their colour in the tray when another colour is picked", async ({ page }) => {
  await page.goto(`/?teacher=1&date=${date(2)}`);
  await openDay(page, 2);
  // Day 2 starts with the points step: play it to reach the snowman.
  await play.points(page, load("a2b1", 2).activities[0]);
  await press(page.locator('.sw[data-c="noir"]'));
  await press(page.locator('.sticker[data-piece="echarpe"]'));
  await press(page.locator('.sw[data-c="jaune"]'));
  const fill = p => page.locator(`.sticker[data-piece="${p}"] svg [fill]`).evaluateAll(n => n.map(x => x.getAttribute("fill")));
  expect(await fill("echarpe")).toContain("#22252b");
  expect(await fill("echarpe")).not.toContain("#f0c02f");
  expect(await fill("bonnet")).toContain("#f0c02f");
  await expect(page.locator(".decor .scene-wrap [data-piece='echarpe']")).toHaveAttribute("data-color", "noir");
});
