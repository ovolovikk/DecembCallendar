// T3 Glisser-déposer: put each text under its picture (emoji "target" or "photo"). Drag, or tap text then tap picture.
// "dates": the "def" targets are dates (narrow label, wide slot). "hint2": message after two misses on the same card.
// Optional: per pair "tag" (e.g. "familier · tu", shown on the match) and "note" (explanation); act "wrongHint".
import { el, esc, shuffle, flash } from "../lib/util.js";
import { say } from "../lib/speech.js";
import { dnd } from "../lib/dnd.js";

export default function drag(body, act, api) {
  return new Promise(done => {
    const pairs = act.pairs.map((p, k) => ({ ...p, k: String(k) }));
    const tries = {};
    let left = pairs.length;
    body.innerHTML = api.intro(act.intro);
    const tray = el("div", "tray"); tray.setAttribute("aria-label", "Phrases à placer");
    const zones = el("div", "zones");
    for (const p of shuffle(pairs)) {
      const b = el("button", "chip dnd-item", esc(p.text)); b.type = "button"; b.dataset.k = p.k;
      tray.appendChild(b);
    }
    for (const p of shuffle(pairs)) {
      const z = el("button", "zone dnd-zone", (p.photo ? `<img class="ph" src="${esc(api.asset(p.photo))}" alt="">` : p.def ? `<span class="d">${esc(p.def)}</span>` : `<span class="pic" aria-hidden="true">${esc(p.target)}</span>`) + `<span class="slot">?</span>`);
      z.type = "button"; z.dataset.k = p.k; z.setAttribute("aria-label", p.photo ? `Photo ${+p.k + 1}` : p.def ? `${act.dates ? "Date" : "Définition"} : ${p.def}` : `Case ${p.targetLabel || p.target}`);
      if (p.photo) z.classList.add("photo");
      if (p.def) z.classList.add("def");
      if (act.dates) z.classList.add("date");
      zones.appendChild(z);
    }
    const area = el("div"); area.style.cssText = "display:flex;flex-direction:column;gap:14px";
    area.append(tray, zones);
    body.appendChild(area);
    const next = el("button", "btn gold", "Continuer"); next.type = "button"; next.hidden = true;
    const ck = api.checker(body, { hint: act.hint, onSolution: () => solveAll() });
    ck.row.append(el("span", "spacer"), next);
    next.onclick = () => done();

    const fill = (z, p) => {
      z.classList.add("filled"); z.disabled = true;
      z.querySelector(".slot").textContent = p.text;
      // After the match: original title in brackets, poster (optional).
      if (p.original) z.querySelector(".slot").insertAdjacentHTML("beforeend", ` <span class="orig">(${esc(p.original)})</span>`);
      if (p.tag) z.querySelector(".slot").insertAdjacentHTML("beforeend", ` <span class="tag">${esc(p.tag)}</span>`);
      if (p.poster) z.querySelector(".slot").insertAdjacentHTML("afterbegin", `<img class="poster" src="${esc(api.asset(p.poster))}" alt="">`);
      z.setAttribute("aria-label", `${p.photo ? "Photo" : p.def || p.target} : ${p.text}`);
      tray.querySelector(`[data-k="${p.k}"]`)?.remove();
      left--;
    };
    const finishIfDone = (asSolution) => {
      if (left > 0) return;
      ck.lock(); ck.good(asSolution ? "Voilà la solution." : "✓ Bravo, tout est à sa place !");
      next.hidden = false; next.focus();
    };
    const solveAll = () => {
      for (const p of pairs) {
        const z = zones.querySelector(`[data-k="${p.k}"]`);
        if (!z.classList.contains("filled")) { fill(z, p); api.item(false); }
      }
      finishIfDone(true);
    };
    dnd(area, {
      signal: api.signal,
      onDrop(item, z) {
        if (z.classList.contains("filled")) return;
        const p = pairs[+item.dataset.k];
        if (item.dataset.k === z.dataset.k) {
          fill(z, p); say(p.text);
          api.item(!tries[p.k]);
          ck.good("✓ Oui !" + (p.note ? " " + p.note : ""));
          finishIfDone(false);
        } else {
          tries[p.k] = (tries[p.k] || 0) + 1;
          flash(z, "bad"); flash(item);
          ck.bad(act.hint2 && tries[p.k] >= 2 ? "✗ " + act.hint2 : act.wrongHint ? "✗ " + act.wrongHint : undefined);
        }
      },
    });
  });
}
