// Runs a day's activities in sequence inside the modal, then shows the Bravo screen.
// Each template: `export default async function (body, activity, api)` resolving when the step is finished.
import { el, esc, starStr, toast, flash, wait } from "./lib/util.js";
import { say } from "./lib/speech.js";
import { isOnTime, starsFor } from "./lib/dates.js";
import { confetti } from "./lib/confetti.js";

export const TYPES = ["flip", "memory", "quiz", "poll", "drag", "points", "decor", "video", "swipe", "highlight", "sort", "tree", "read", "gaps", "order", "catch", "sapin", "voyage", "compare", "song", "salon", "sentence", "opinions", "pourqui", "write", "sudoku", "ambiance", "lettre", "crossword", "menu", "pret", "hiver"];
// Shown on the Bravo screen, one at random.
const MEMES = ["content/memes/1.jpg", "content/memes/2.jpg", "content/memes/3.jpg"];

export function runDay(data, env) {
  let ctrl = null;

  const drawSteps = (i, n) => {
    env.steps.innerHTML = Array.from({ length: n }, (_, k) => `<i class="${k < i ? "done" : k === i ? "on" : ""}"></i>`).join("");
  };

  function fail(msg, err) {
    if (err) console.error(err);
    env.body.innerHTML = `<div class="error-box"><strong>Oups !</strong> ${esc(msg)}</div>
      <div class="row"><button class="btn gold" type="button" id="home">Retour au calendrier</button></div>`;
    env.body.querySelector("#home").onclick = env.close;
  }

  async function play() {
    ctrl?.abort();
    ctrl = new AbortController();
    const signal = ctrl.signal;
    const acts = data.activities || [];
    const ctx = { errors: 0, right: 0, total: 0, answers: [], cats: {}, shared: {} };
    for (let i = 0; i < acts.length; i++) {
      if (signal.aborted) return;
      drawSteps(i, acts.length + 1);
      env.body.innerHTML = "";
      env.sheet.scrollTop = 0;
      const act = acts[i];
      if (!TYPES.includes(act.type)) { fail(`Type d'activité inconnu : « ${act.type} ».`); return; }
      let mod;
      try { mod = await import(`./templates/${act.type}.js`); }
      catch (e) { fail("Impossible de charger cette activité. Vérifie ta connexion.", e); return; }
      if (signal.aborted) return;
      const api = makeApi({ env, ctx, signal, i, n: acts.length, act, data, base: `content/${data.level}/`, replay: play, finish: () => save(ctx) });
      try { await mod.default(env.body, act, api); }
      catch (e) { if (!signal.aborted) fail("Cette activité a un problème.", e); return; }
    }
    if (signal.aborted) return;
    drawSteps(acts.length, acts.length + 1);
    bravo(ctx);
  }

  /** Counts the stars and saves the day (once per play). A last step may call it early with api.finish(). */
  function save(ctx) {
    if (ctx.result) return ctx.result;
    // "stars": [n2, n3] in the day file = right answers needed for 2 ★ and 3 ★ (instead of 60 % / 80 %).
    const raw = data.stars ? 1 + data.stars.filter(n => ctx.right >= n).length : starsFor(ctx.right, ctx.total);
    const late = !isOnTime(env.now(), env.year, data.day);
    const stars = late ? Math.min(2, raw) : raw;
    if (!env.teacher) {
      env.store.finish(data.day, stars, { errors: ctx.errors, late, vocab: data.vocab || [], answers: ctx.answers });
      env.onFinish?.();
    }
    const s = env.store, before = s.stars(data.day);
    return ctx.result = { stars, late, opened: s.openedCount() + (s.isOpened(data.day) ? 0 : 1), total: s.starTotal() - before + Math.max(before, stars) };
  }

  function bravo(ctx) {
    const { stars, late } = save(ctx);
    const best = env.teacher ? stars : env.store.stars(data.day);
    const errTxt = ctx.errors === 0 ? "Aucune erreur, parfait !" : `${ctx.errors} ${ctx.errors > 1 ? "erreurs" : "erreur"}.`;
    env.body.innerHTML = `<div class="bravo">
        <h3>Bravo !</h3>
        <div class="big-stars" role="img" aria-label="${stars} étoiles sur 3">${starStr(stars)}</div>
        ${ctx.total ? `<div class="score">${ctx.right} / ${ctx.total} ${data.stars ? "bonnes réponses" : "du premier coup"}</div>` : ""}
        ${Object.keys(ctx.cats).length ? `<ul class="cats">${Object.entries(ctx.cats).map(([k, c]) => `<li><strong>${esc(k)}</strong> : ${c.right} / ${c.total}</li>`).join("")}</ul>` : ""}
        <p class="small">${errTxt}${late ? " Case terminée après la date : 2 ★ maximum." : ""}${best > stars ? ` Ton meilleur score reste ${best} ★.` : ""}</p>
        <img class="meme" src="${esc(data.meme ? "content/memes/" + data.meme : MEMES[Math.random() * MEMES.length | 0])}" alt="" loading="lazy">
        ${data.vocab?.length ? `<p class="small">📒 ${data.vocab.length} mots ajoutés au carnet.</p>` : ""}
        ${env.teacher ? `<p class="small"><strong>Mode prof</strong> : rien n'est enregistré.</p>` : ""}
        ${!env.teacher && env.connectUrl?.() ? `<a class="btn ghost tg-nudge" href="${esc(env.connectUrl())}" target="_blank" rel="noopener">✈️ Envoyer mes résultats à ma prof</a>` : ""}
      </div>
      <div class="row center"><button class="btn ghost" id="again" type="button">Rejouer</button>
      <button class="btn gold" id="home" type="button">Retour au calendrier</button></div>`;
    env.body.querySelector("#again").onclick = play;
    env.body.querySelector("#home").onclick = env.close;
    env.body.querySelector("#home").focus();
    confetti();
  }

  play();
  return { abort: () => ctrl?.abort() };
}

function makeApi({ env, ctx, signal, i, n, act, data, base, replay, finish }) {
  const api = {
    teacher: env.teacher,
    signal,
    say, toast, flash, el, esc,
    wait: ms => wait(ms),
    step: `Étape ${i + 1} / ${n}`,
    /** The whole day (read-only), e.g. to re-read an earlier step's texts. */
    day: data,
    /** State shared by the steps of one play (e.g. the opinions shown again on the final card). */
    shared: ctx.shared,
    /** Starts the day again from the first step. */
    replay,
    /** Saves the day before the last step is over. Returns { stars, opened, total }. */
    finish,
    /** The student's own word (kept in this browser only). */
    mot: () => env.store.prog.mot,
    setMot: (word, inCarnet) => { if (!env.teacher) env.store.setMot(data.day, word, inCarnet); },
    openCarnet: () => env.openCarnet(),
    scrollTop() { env.sheet.scrollTop = 0; },
    /** URL of a file next to the day JSON (photos: "img/…"). */
    asset: p => base + p,
    /** Intro paragraph with a small kicker above. */
    intro(text, kicker) {
      const k = kicker || act.title || api.step;
      return `<p class="intro"><span class="k">${esc(k)}</span>${esc(text || "")}</p>`;
    },
    error(k = 1) { ctx.errors += k; },
    /** Written answer for the teacher (sent with the day's result). */
    answer(label, text) { if (String(text || "").trim()) ctx.answers.push({ label: String(label || ""), text: String(text).trim() }); },
    /** One graded item finished. */
    item(firstTry, cat) {
      ctx.total++; if (firstTry) ctx.right++;
      if (cat) { const c = ctx.cats[cat] ||= { right: 0, total: 0 }; c.total++; if (firstTry) c.right++; }
    },
    /** Feedback line + Indice / Voir la solution controls. */
    checker(parent, { hint, onHint, onSolution } = {}) {
      const fb = el("p", "fb"); fb.setAttribute("aria-live", "polite");
      const row = el("div", "row");
      const hb = el("button", "btn ghost", "Indice"); hb.type = "button";
      const sb = el("button", "btn ghost", "Voir la solution"); sb.type = "button";
      row.append(hb, sb);
      parent.append(fb, row);
      let wrong = 0, used = false, h = hint;
      const msg = (t, cls = "") => { fb.className = "fb " + cls; fb.textContent = t; };
      const sync = () => {
        hb.hidden = !(h || onHint); hb.disabled = used;
        sb.hidden = !onSolution || !(env.teacher || wrong >= 2);
      };
      hb.onclick = () => { if (used) return; used = true; sync(); if (h) msg("💡 " + h); onHint?.(); };
      sb.onclick = () => onSolution?.();
      sync();
      return {
        fb, row,
        get wrong() { return wrong; },
        good(t = "✓ Oui !") { msg(t, "good"); },
        bad(t = "✗ Essaie encore.") { wrong++; ctx.errors++; msg(t, "bad"); sync(); },
        info(t) { msg(t); },
        lock() { hb.hidden = true; sb.hidden = true; },
        reset(newHint) { wrong = 0; used = false; h = newHint; msg(""); sync(); },
      };
    },
  };
  return api;
}
