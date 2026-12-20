// T19 Tri: put cards into 2–4 baskets. feedback "instant" (each card) or "end" (Vérifier at the end).
// "one": show the cards one by one; "hint2": message after two misses on the same card.
// Optional per item "note": one sentence shown when the card lands in the right basket (instant mode).
import { el, esc, shuffle, flash } from "../lib/util.js";
import { say } from "../lib/speech.js";
import { dnd } from "../lib/dnd.js";

export default function sort(body, act, api) {
  return new Promise(done => {
    const instant = act.feedback !== "end";
    const items = act.items.map((x, k) => ({ ...x, k: String(k) }));
    const tries = {};
    // "img" (picture file) wins over "emoji".
    const face = it => (it.img ? `<img class="chip-img" src="${esc(api.asset(it.img))}" alt="" draggable="false">` : it.emoji ? `<span aria-hidden="true">${esc(it.emoji)}</span> ` : "") + esc(it.text);
    const placed = new Map(); // k -> basket id (end mode)
    body.innerHTML = api.intro(act.intro);
    const area = el("div"); area.style.cssText = "display:flex;flex-direction:column;gap:14px";
    const tray = el("div", "tray" + (act.one ? " one" : "")); tray.setAttribute("aria-label", "Cartes à trier");
    const baskets = el("div", "baskets");
    for (const it of shuffle(items)) {
      const b = el("button", "chip dnd-item", face(it)); b.type = "button"; b.dataset.k = it.k; tray.appendChild(b);
    }
    for (const bk of act.baskets) {
      const z = el("button", "basket dnd-zone", `<span class="bh"><span class="e" aria-hidden="true">${esc(bk.emoji || "")}</span>${esc(bk.label)}</span><span class="in"></span>`);
      z.type = "button"; z.dataset.b = bk.id; z.setAttribute("aria-label", bk.label);
      baskets.appendChild(z);
    }
    area.append(tray, baskets); body.appendChild(area);
    const row = el("div", "row");
    const check = el("button", "btn gold", "Vérifier"); check.type = "button"; check.hidden = true;
    const ck = api.checker(body, { hint: act.hint, onSolution: () => solve() });
    ck.row.append(el("span", "spacer"), check);
    const basketEl = id => baskets.querySelector(`[data-b="${CSS.escape(id)}"]`);
    const addTo = (it, id, pending) => {
      const s = el("span", pending ? "pending" : "", esc(it.text)); s.dataset.k = it.k;
      basketEl(id).querySelector(".in").appendChild(s);
      tray.querySelector(`[data-k="${it.k}"]`)?.remove();
    };
    const finish = asSolution => {
      ck.lock(); check.hidden = true;
      ck.good(asSolution ? "Voilà la solution." : "✓ Bravo, tout est bien rangé !");
      const go = el("button", "btn gold", "Continuer"); go.type = "button"; go.onclick = () => done();
      ck.row.append(go); go.focus();
    };
    const solve = () => {
      for (const it of items) {
        if (tray.querySelector(`[data-k="${it.k}"]`) || placed.has(it.k)) {
          baskets.querySelector(`.in [data-k="${it.k}"]`)?.remove();
          addTo(it, it.basket, false); api.item(false); placed.delete(it.k);
        }
      }
      finish(true);
    };
    check.onclick = () => {
      let wrong = 0;
      for (const [k, id] of placed) {
        const it = items[+k];
        const s = baskets.querySelector(`.in [data-k="${k}"]`);
        if (id === it.basket) { s.classList.remove("pending"); api.item(!tries[k]); placed.delete(k); }
        else {
          wrong++; tries[k] = 1; s.remove(); placed.delete(k);
          const b = el("button", "chip dnd-item", face(it)); b.type = "button"; b.dataset.k = k; tray.appendChild(b);
        }
      }
      check.hidden = true;
      if (wrong) { ck.bad(`✗ ${wrong} ${wrong > 1 ? "cartes ne sont pas" : "carte n'est pas"} à la bonne place. Essaie encore.`); api.error(wrong - 1); }
      else finish(false);
    };
    dnd(area, {
      signal: api.signal,
      onDrop(item, z) {
        const it = items[+item.dataset.k];
        if (instant) {
          if (z.dataset.b === it.basket) {
            addTo(it, it.basket, false); say(it.text); api.item(!tries[it.k]); ck.good("✓ Oui !" + (it.note ? " " + it.note : ""));
            if (!tray.children.length) finish(false);
          } else {
            tries[it.k] = (tries[it.k] || 0) + 1; flash(z, "bad"); flash(item);
            ck.bad(act.hint2 && tries[it.k] >= 2 ? "✗ " + act.hint2 : undefined);
          }
        } else {
          placed.set(it.k, z.dataset.b); addTo(it, z.dataset.b, true); say(it.text);
          if (!tray.children.length) { check.hidden = false; check.focus(); }
        }
      },
    });
  });
}
