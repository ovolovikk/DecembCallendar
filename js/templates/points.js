// T16 Points à découvrir: learn the words on a picture, then "Où est … ?".
// With "questions" ({ text, word }) the check asks those riddles instead ("learn": false skips the first part).
import { el, esc, shuffle, flash, wait } from "../lib/util.js";
import { say } from "../lib/speech.js";
import { renderScene } from "../lib/scenes.js";

export default function points(body, act, api) {
  return new Promise(done => {
    const pts = act.points;
    const seen = new Set();
    body.innerHTML = api.intro(act.intro);
    const wrap = el("div", "scene-wrap scene-" + act.scene.name, renderScene(act.scene.name, act.scene.pieces || {}));
    body.appendChild(wrap);
    const label = el("div", "pt-label"); label.hidden = true; wrap.appendChild(label);
    const btns = pts.map((p, i) => {
      const b = el("button", "pt", String(i + 1)); b.type = "button";
      b.style.left = p.x + "%"; b.style.top = p.y + "%";
      b.setAttribute("aria-label", `Point ${i + 1}`);
      wrap.appendChild(b); return b;
    });
    const showLabel = (i) => {
      label.textContent = pts[i].word; label.hidden = false;
      placeLabel(label, btns[i], btns, wrap);
    };
    const status = el("p", "counter"); status.style.textAlign = "center";
    const row = el("div", "row center");
    const ready = el("button", "btn gold", "Je suis prêt(e) !"); ready.type = "button";
    row.appendChild(ready);
    body.append(status, row);

    /* ---- learn mode ---- */
    let mode = "learn";
    const upd = () => {
      status.textContent = `${seen.size} / ${pts.length} mots découverts`;
      ready.disabled = !api.teacher && seen.size < pts.length;
    };
    btns.forEach((b, i) => b.onclick = () => {
      if (mode === "learn") {
        seen.add(i); b.classList.add("seen"); b.setAttribute("aria-label", pts[i].word);
        showLabel(i); say(pts[i].word); upd();
      } else onGuess(i, b);
    });
    upd();
    ready.onclick = () => (act.quiz === false ? done() : startQuiz());

    /* ---- check mode ---- */
    let order = [], qi = 0, ask, ck, wrongHere = 0;
    function startQuiz() {
      mode = "quiz"; label.hidden = true; row.remove(); status.remove();
      btns.forEach((b, i) => { b.classList.remove("seen"); b.textContent = "?"; b.setAttribute("aria-label", `Point ${i + 1}`); });
      order = act.questions ? shuffle(act.questions.map(q => pts.findIndex(p => p.word === q.word))) : shuffle(pts.map((_, i) => i));
      ask = el("p", "ask"); wrap.before(ask);
      ck = api.checker(body, { hint: act.hint, onSolution: () => solve() });
      nextQ();
    }
    function nextQ() {
      if (qi >= order.length) {
        ck.lock(); ck.good("✓ Bravo, tu connais tous les mots !");
        const go = el("button", "btn gold", "Continuer"); go.type = "button"; go.onclick = () => done();
        ck.row.append(go); go.focus(); return;
      }
      wrongHere = 0;
      const w = pts[order[qi]].word;
      const riddle = act.questions?.find(q => q.word === w);
      if (riddle) { ask.innerHTML = `<span class="riddle">${esc(riddle.text)}</span>`; say(riddle.text); }
      else {
        const v = /^les /i.test(w) ? "sont" : "est";
        ask.innerHTML = `Où ${v} <strong>${esc(w)}</strong> ?`;
        say(`Où ${v} ${w} ?`);
      }
      ck.reset(act.hint);
    }
    async function onGuess(i, b) {
      if (b.classList.contains("found")) return;
      const target = order[qi];
      if (i === target) {
        b.classList.add("found"); b.textContent = "✓"; b.setAttribute("aria-label", pts[i].word);
        showLabel(i); say(pts[i].word);
        api.item(wrongHere === 0); ck.good(act.questions ? `✓ Oui, c'est ${pts[i].word} !` : "✓ Oui !");
        qi++; await wait(700); nextQ();
      } else {
        wrongHere++; flash(b, "no"); ck.bad();
      }
    }
    async function solve() {
      const i = order[qi], b = btns[i];
      b.classList.add("found"); b.textContent = "✓"; showLabel(i);
      api.item(false); ck.good(`C'est ici : ${pts[i].word}.`);
      qi++; await wait(1200); nextQ();
    }
    // Riddles only: no learning part.
    if (act.learn === false) startQuiz();
  });
}

/** Put the label next to its point on the side that hides no other point (above, below, right, left), inside the picture. */
export function placeLabel(label, btn, all, wrap) {
  const W = wrap.getBoundingClientRect();
  const rel = r => ({ l: r.left - W.left, t: r.top - W.top, r: r.right - W.left, b: r.bottom - W.top });
  const me = rel(btn.getBoundingClientRect());
  const cx = (me.l + me.r) / 2, cy = (me.t + me.b) / 2, rad = (me.r - me.l) / 2, gap = 6;
  const lw = label.offsetWidth, lh = label.offsetHeight;
  const others = all.filter(b => b !== btn).map(b => rel(b.getBoundingClientRect()));
  const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), Math.max(lo, hi));
  const up = cy - rad - gap - lh, down = cy + rad + gap, right = cx + rad + gap, left = cx - rad - gap - lw;
  // Straight sides first, then shifted and diagonal ones for crowded spots.
  const spots = [
    [cx - lw / 2, up], [cx - lw / 2, down], [right, cy - lh / 2], [left, cy - lh / 2],
    [cx - rad, up], [cx + rad - lw, up], [cx - rad, down], [cx + rad - lw, down],
    [right, up + lh / 2], [left, up + lh / 2], [right, down - lh / 2], [left, down - lh / 2],
    [right, up], [left, up], [right, down], [left, down],
  ].map(([x, y]) => [clamp(x, 2, W.width - lw - 2), clamp(y, 2, W.height - lh - 2)]);
  const hit = (x, y, o, pad = 3) => Math.max(0, Math.min(x + lw, o.r + pad) - Math.max(x, o.l - pad)) * Math.max(0, Math.min(y + lh, o.b + pad) - Math.max(y, o.t - pad));
  // Covering another point is far worse than covering its own point (after clamping at an edge).
  const score = ([x, y]) => others.reduce((s, o) => s + hit(x, y, o), 0) * 10 + hit(x, y, me, 0);
  const [x, y] = spots.reduce((best, s) => (score(s) < score(best) ? s : best));
  label.style.left = x + "px"; label.style.top = y + "px";
}
