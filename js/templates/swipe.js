// T20 Swipe: one card at a time, swipe right/left, arrow keys, or the two buttons. No timer.
import { el, esc, flash, wait, reduced, richText, shuffle } from "../lib/util.js";
import { say } from "../lib/speech.js";

export default function swipe(body, act, api) {
  return new Promise(done => {
    const L = act.labels?.left || "Faux", R = act.labels?.right || "Vrai";
    const cards = act.shuffle === false ? act.cards : shuffle(act.cards);
    let i = 0, wrongHere = 0, busy = false;
    body.innerHTML = api.intro(act.intro) +
      (act.text ? `<details class="reread"><summary>${esc(act.textTitle || "Relire le texte")}</summary><div class="read-text">${richText(act.text)}</div></details>` : "") +
      `<div class="swipe-stage">
        <div class="counter" id="sc"></div>
        <div class="deck" id="deck"></div>
        <div class="swipe-btns"><button class="btn no" type="button" id="bl">← ${esc(L)}</button><button class="btn yes" type="button" id="br">${esc(R)} →</button></div>
      </div>`;
    const deck = body.querySelector("#deck");
    const ck = api.checker(body, { hint: null, onSolution: () => solve() });
    let card;
    const draw = () => {
      if (i >= cards.length) {
        ck.lock(); ck.good("✓ Bravo, c'est fini !");
        body.querySelector(".swipe-btns").hidden = true; deck.hidden = true;
        const go = el("button", "btn gold", "Continuer"); go.type = "button"; go.onclick = () => done();
        ck.row.append(go); go.focus(); return;
      }
      wrongHere = 0; busy = false;
      const c = cards[i];
      body.querySelector("#sc").textContent = `${i + 1} / ${cards.length}`;
      deck.innerHTML = "";
      card = el("div", "scard", `<div>${c.image ? `<span class="e" aria-hidden="true">${esc(c.image)}</span>` : ""}${esc(c.text)}</div>`);
      card.setAttribute("role", "group"); card.setAttribute("aria-label", c.text);
      deck.appendChild(card);
      ck.reset(c.hint);
      bindDrag(card);
    };
    const answer = async right => {
      if (busy || i >= cards.length) return;
      const c = cards[i];
      if (right === !!c.answer) {
        busy = true;
        api.item(wrongHere === 0);
        ck.good(`✓ ${c.answer ? R : L} ! ${c.explanation || ""}`);
        say(c.text);
        card.style.transform = `translateX(${right ? 140 : -140}%) rotate(${right ? 14 : -14}deg)`;
        await wait(reduced ? 300 : 1300);
        i++; draw();
      } else {
        wrongHere++; card.style.transform = ""; card.classList.remove("l", "r");
        flash(card, "bad"); ck.bad();
      }
    };
    const solve = async () => {
      busy = true; const c = cards[i];
      api.item(false);
      ck.good(`Solution : ${c.answer ? R : L}. ${c.explanation || ""}`);
      await wait(1800); i++; draw();
    };
    function bindDrag(cd) {
      let sx = null, id = null, dx = 0;
      cd.addEventListener("pointerdown", e => { if (busy) return; sx = e.clientX; id = e.pointerId; dx = 0; cd.setPointerCapture?.(id); cd.classList.add("drag"); });
      cd.addEventListener("pointermove", e => {
        if (sx == null || e.pointerId !== id) return;
        dx = e.clientX - sx;
        cd.style.transform = `translateX(${dx}px) rotate(${dx / 18}deg)`;
        cd.classList.toggle("r", dx > 40); cd.classList.toggle("l", dx < -40);
      });
      const up = e => {
        if (sx == null || e.pointerId !== id) return;
        sx = null; cd.classList.remove("drag");
        if (Math.abs(dx) > 80) answer(dx > 0);
        else { cd.style.transform = ""; cd.classList.remove("l", "r"); }
      };
      cd.addEventListener("pointerup", up); cd.addEventListener("pointercancel", up);
    }
    body.querySelector("#bl").onclick = () => answer(false);
    body.querySelector("#br").onclick = () => answer(true);
    document.addEventListener("keydown", e => {
      if (e.key === "ArrowLeft") { e.preventDefault(); answer(false); }
      if (e.key === "ArrowRight") { e.preventDefault(); answer(true); }
    }, { signal: api.signal });
    api.signal.addEventListener("abort", () => { busy = true; });
    draw();
  });
}
