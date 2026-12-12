// Compare: one statement at a time, three answers. Swipe right / left / down, arrow keys → ← ↓, or the three buttons.
// One try per card: green or red frame, then the sentence from the text that says it. Summary at the end.
// JSON: { choices: { right: {id, label}, left: {id, label}, down: {id, label} }, cards: [{ text, answer, explanation, time? }] }
// With "src" (our video): the video above the cards, and "Revoir ce passage" after each answer that has a "time".
import { el, esc, richText, shuffle } from "../lib/util.js";
import { clipBox, videoPanel } from "../lib/clip.js";
import { say } from "../lib/speech.js";

const DIRS = ["left", "down", "right"];
const ARROW = { left: "←", down: "↓", right: "→" };
const KEY = { ArrowLeft: "left", ArrowDown: "down", ArrowRight: "right" };

export default function compare(body, act, api) {
  return new Promise(done => {
    const ch = act.choices;
    const label = id => DIRS.map(d => ch[d]).find(c => c.id === id)?.label || id;
    const cards = act.shuffle === false ? act.cards : shuffle(act.cards);
    const missed = [];
    let i = 0, state = "idle", card;

    // Texts to re-read: the stops of the day's "voyage" step.
    const texts = (api.day?.activities || []).filter(a => a.type === "voyage").flatMap(a => a.stops);
    body.innerHTML = api.intro(act.intro) +
      (texts.length ? `<details class="reread"><summary>Relire les textes</summary><div class="read-text">${texts.map(s => `<h3>${esc(s.heading || s.label)}</h3>${richText(s.text)}`).join("")}</div></details>` : "") +
      `<div class="cmp-stage">
        <span class="cmp-edge e-left" aria-hidden="true">← ${esc(ch.left.label)}</span>
        <span class="cmp-edge e-right" aria-hidden="true">${esc(ch.right.label)} →</span>
        <div class="counter" id="sc"></div>
        <div class="deck cmp-deck" id="deck"></div>
        <span class="cmp-edge e-down" aria-hidden="true">↓ ${esc(ch.down.label)}</span>
        <div class="cmp-btns">${DIRS.map(d => `<button class="btn cmp-b b-${d}" type="button" data-dir="${d}">${d === "right" ? `${esc(ch[d].label)} ${ARROW[d]}` : `${ARROW[d]} ${esc(ch[d].label)}`}</button>`).join("")}</div>
        <p class="fb" id="cfb" aria-live="polite"></p>
        <div class="row center"><button class="btn gold" type="button" id="cnext" hidden>Suivant</button>${api.teacher ? `<button class="btn ghost" type="button" id="csol">Voir la solution</button>` : ""}</div>
      </div>`;
    if (act.src) body.querySelector(".cmp-stage").before(videoPanel(api, act));
    const deck = body.querySelector("#deck"), fb = body.querySelector("#cfb"), next = body.querySelector("#cnext");
    const btns = [...body.querySelectorAll(".cmp-b")];
    const sol = body.querySelector("#csol");

    function draw() {
      if (i >= cards.length) return summary();
      state = "idle";
      const c = cards[i];
      body.querySelector("#sc").textContent = `${i + 1} / ${cards.length}`;
      deck.innerHTML = "";
      card = el("div", "scard cmp-card", `<div>${esc(c.text)}</div>`);
      card.setAttribute("role", "group"); card.setAttribute("aria-label", c.text);
      deck.appendChild(card);
      fb.className = "fb"; fb.textContent = "";
      next.hidden = true; btns.forEach(b => { b.disabled = false; b.classList.remove("pick", "right"); });
      body.querySelector(".cmp-stage .clip")?.remove();
      if (sol) sol.hidden = false;
      bindDrag(card);
    }

    function answer(dir, shown = false) {
      if (state !== "idle" || i >= cards.length) return;
      state = "answered";
      const c = cards[i], pick = ch[dir].id, ok = !shown && pick === c.answer;
      api.item(ok);
      if (!ok && !shown) { api.error(); missed.push(c); }
      card.style.transform = ""; card.classList.remove("l", "r", "d");
      card.classList.add(ok || shown ? "ok" : "ko");
      card.insertAdjacentHTML("beforeend", `<span class="cmp-tag">${ok ? "✓" : shown ? "" : "✗"} ${esc(label(c.answer))}</span>`);
      btns.forEach(b => {
        b.disabled = true;
        if (b.dataset.dir === dir && !shown) b.classList.add("pick");
        if (ch[b.dataset.dir].id === c.answer) b.classList.add("right");
      });
      fb.className = "fb " + (ok || shown ? "good" : "bad");
      fb.textContent = (ok ? "✓ Oui ! " : shown ? "" : `✗ Non : ${label(c.answer)}. `) + (c.explanation || "");
      if (act.src && c.time) fb.after(clipBox(api, act.src, c.time, { label: "▶ Revoir ce passage" }));
      if (sol) sol.hidden = true;
      say(c.text);
      next.textContent = i === cards.length - 1 ? "Voir le résultat" : "Suivant";
      next.hidden = false; next.focus({ preventScroll: true });
    }
    next.onclick = () => { i++; draw(); };
    if (sol) sol.onclick = () => answer(DIRS.find(d => ch[d].id === cards[i].answer), true);

    function summary() {
      state = "end";
      const right = cards.length - missed.length;
      const stage = body.querySelector(".cmp-stage");
      stage.innerHTML = `<div class="cmp-sum">
          <p class="cmp-score">${right} / ${cards.length}</p>
          <p>${missed.length === 0 ? "Parfait, aucune erreur !" : missed.length === 1 ? "Une seule erreur, très bien !" : `${missed.length} erreurs. Regarde les bonnes réponses :`}</p>
          ${missed.length ? `<ul class="cmp-miss">${missed.map(c => `<li><span>${esc(c.text)}</span> <strong>${esc(label(c.answer))}</strong></li>`).join("")}</ul>` : ""}
        </div>`;
      const r = el("div", "row center");
      const go = el("button", "btn gold", "Continuer"); go.type = "button"; go.onclick = () => done();
      r.appendChild(go); stage.appendChild(r); go.focus({ preventScroll: true });
    }

    function bindDrag(cd) {
      let sx = null, sy = 0, id = null, dx = 0, dy = 0;
      const dirOf = () => (dy > 70 && dy > Math.abs(dx) ? "down" : Math.abs(dx) > 80 ? (dx > 0 ? "right" : "left") : null);
      cd.addEventListener("pointerdown", e => { if (state !== "idle") return; sx = e.clientX; sy = e.clientY; id = e.pointerId; dx = dy = 0; cd.setPointerCapture?.(id); cd.classList.add("drag"); });
      cd.addEventListener("pointermove", e => {
        if (sx == null || e.pointerId !== id) return;
        dx = e.clientX - sx; dy = Math.max(0, e.clientY - sy);
        cd.style.transform = `translate(${dx}px, ${dy}px) rotate(${dx / 18}deg)`;
        const d = dirOf();
        cd.classList.toggle("r", d === "right"); cd.classList.toggle("l", d === "left"); cd.classList.toggle("d", d === "down");
      });
      const up = e => {
        if (sx == null || e.pointerId !== id) return;
        sx = null; cd.classList.remove("drag");
        const d = dirOf();
        if (d) answer(d);
        else { cd.style.transform = ""; cd.classList.remove("l", "r", "d"); }
      };
      cd.addEventListener("pointerup", up); cd.addEventListener("pointercancel", up);
    }
    btns.forEach(b => b.onclick = () => answer(b.dataset.dir));
    document.addEventListener("keydown", e => {
      if (!KEY[e.key] || state !== "idle" || e.target.closest?.("summary, details[open] *")) return;
      e.preventDefault(); answer(KEY[e.key]);
    }, { signal: api.signal });
    draw();
  });
}
