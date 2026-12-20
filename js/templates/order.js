// Remettre dans l'ordre: tap the cards in order to fill numbered slots, then Vérifier.
// "items": in the right order; an array entry is a group whose cards may go in any order among themselves.
// Optional "scale": { "top": "+5 °C", "bottom": "−25 °C" } draws a thermometer beside the slots.
// Optional "youtube" (or our own "src"): the video stays available above the task.
// "listen": a 🔊 button beside every card. Cards can also be dragged to a slot with the mouse.
import { el, esc, shuffle, flash } from "../lib/util.js";
import { videoPanel } from "../lib/clip.js";
import { say } from "../lib/speech.js";
import { dnd } from "../lib/dnd.js";

export default function order(body, act, api) {
  return new Promise(done => {
    // Flatten: each card knows the range of slots it may take.
    const items = [];
    for (const g of act.items) {
      const grp = Array.isArray(g) ? g : [g], from = items.length;
      for (const t of grp) items.push({ text: t, from, to: from + grp.length - 1, k: String(items.length) });
    }
    const n = items.length;
    const slots = Array(n).fill(null); // slot -> item
    const locked = new Set(), tries = {};

    body.innerHTML = api.intro(act.intro) + (act.youtube ? videoBox(act) : "");
    if (act.src) body.appendChild(videoPanel(api, act));
    const tray = el("div", "tray"); tray.setAttribute("aria-label", "Cartes à placer");
    for (const it of mixed(items)) tray.appendChild(chip(it));
    const list = el("ol", "ord");
    // scale.marks: { "<place>": "0 °C" } draws a temperature line above that place.
    const marks = act.scale?.marks || {};
    const slotEls = [];
    let box = null; // current tie group, if any
    items.forEach((it, i) => {
      const inBox = it.to > it.from && i > it.from;
      if (marks[i + 1]) (inBox ? box.lastChild : list).appendChild(el("li", "ord-mark", `<span>${esc(marks[i + 1])}</span>`));
      // Cards of one group are equally strong: shown together, in any order.
      if (it.to > it.from && i === it.from) {
        box = el("li", "ord-tie", `<span class="tie-cap">= même force · dans n’importe quel ordre</span>`);
        box.appendChild(el("ol", "ord")); list.appendChild(box);
      }
      const li = el("li"); const b = el("button", "ord-slot", `<span class="no">${i + 1}</span><span class="t"></span>`);
      b.type = "button"; b.dataset.i = i; b.setAttribute("aria-label", `Place ${i + 1}, vide`);
      b.onclick = () => takeBack(i);
      li.appendChild(b);
      if (act.listen) { li.classList.add("lis"); const v = ear(() => slots[i]?.text); v.hidden = true; li.appendChild(v); }
      (it.to > it.from ? box.lastChild : list).appendChild(li);
      slotEls.push(b);
    });
    let board = list;
    if (act.scale) {
      board = el("div", "ord-scale" + (act.scale.layout === "row" ? " row" : ""));
      // scale.ticks: evenly spaced labels along the thermometer (+5, 0, −5 … −25) instead of just both ends.
      const t = act.scale.ticks;
      board.append(t?.length
        ? el("div", "thermo ticked", `<i></i><div class="ticks">${t.map(x => `<span>${esc(x)}</span>`).join("")}</div>`)
        : el("div", "thermo", `<span>${esc(act.scale.top)}</span><i></i><span>${esc(act.scale.bottom)}</span>`), list);
    }
    const area = el("div", "ord-area"); area.append(tray, board); body.appendChild(area);

    const check = el("button", "btn gold", "Vérifier"); check.type = "button"; check.hidden = true;
    const ck = api.checker(body, { hint: act.hint, onSolution: () => solve() });
    ck.row.append(el("span", "spacer"), check);

    function ear(text) {
      const v = el("button", "ear", "🔊"); v.type = "button"; v.setAttribute("aria-label", "Écouter la carte");
      v.onclick = () => say(text(), true);
      return v;
    }
    function chip(it) {
      const b = el("button", "chip dnd-item", esc(it.text)); b.type = "button"; b.dataset.k = it.k;
      const box = act.listen ? el("span", "lis") : b;
      if (act.listen) box.append(b, ear(() => it.text));
      b.onclick = () => { if (!b.dataset.dragged) place(it, box); };
      return box;
    }
    dnd(area, {
      signal: api.signal, select: false, zone: ".ord-slot",
      onDrop: (b, z) => {
        const i = +z.dataset.i;
        if (locked.has(i)) return;
        takeBack(i); place(items.find(it => it.k === b.dataset.k), act.listen ? b.parentNode : b, i);
      },
    });
    function draw(i) {
      const it = slots[i], b = slotEls[i];
      b.querySelector(".t").textContent = it ? it.text : "";
      b.classList.toggle("filled", !!it);
      if (act.listen) b.nextSibling.hidden = !it;
      b.classList.toggle("ok", locked.has(i));
      b.disabled = locked.has(i);
      b.setAttribute("aria-label", `Place ${i + 1}, ${it ? it.text : "vide"}`);
    }
    function place(it, chipEl, i = slots.indexOf(null)) {
      if (i < 0) return;
      slots[i] = it; chipEl.remove(); draw(i); say(it.text);
      check.hidden = slots.includes(null);
      if (!check.hidden) check.focus();
    }
    function takeBack(i) {
      const it = slots[i];
      if (!it || locked.has(i)) return;
      slots[i] = null; draw(i); tray.appendChild(chip(it)); check.hidden = true;
    }
    function finish(asSolution) {
      ck.lock(); check.hidden = true;
      ck.good(asSolution ? "Voilà la solution." : act.doneText || "✓ Bravo, tout est dans le bon ordre !");
      const go = el("button", "btn gold", "Continuer"); go.type = "button"; go.onclick = () => done();
      ck.row.append(go); go.focus();
    }
    check.onclick = () => {
      let wrong = 0;
      slots.forEach((it, i) => {
        if (!it || locked.has(i)) return;
        if (i >= it.from && i <= it.to) { locked.add(i); api.item(!tries[it.k]); draw(i); }
        else { wrong++; tries[it.k] = 1; slots[i] = null; draw(i); flash(slotEls[i], "bad"); tray.appendChild(chip(it)); }
      });
      check.hidden = true;
      if (!wrong) return finish(false);
      ck.bad(`✗ ${wrong} ${wrong > 1 ? "cartes ne sont pas" : "carte n'est pas"} à la bonne place. Les bonnes restent en vert.`);
      api.error(wrong - 1);
    };
    function solve() {
      const rest = items.filter(it => !slots.some((s, i) => s === it && locked.has(i))).sort((a, b) => a.from - b.from);
      tray.innerHTML = "";
      slots.forEach((_, i) => { if (!locked.has(i)) slots[i] = null; });
      for (let i = 0, r = 0; i < n; i++) {
        if (locked.has(i)) continue;
        slots[i] = rest[r++]; locked.add(i); api.item(false); draw(i);
      }
      finish(true);
    }
  });
}

/** Shuffle so that no card sits in a place it could legally take, nor right after the one before it (the tray must not hint the order). */
function mixed(items) {
  let best = items, bestHits = Infinity;
  for (let t = 0; t < 200 && bestHits; t++) {
    const s = shuffle(items), hits = s.filter((it, i) => i >= it.from && i <= it.to).length * 10 + s.filter((it, i) => i && +it.k === +s[i - 1].k + 1).length;
    if (hits < bestHits) { best = s; bestHits = hits; }
  }
  return best;
}

function videoBox(act) {
  const id = encodeURIComponent(act.youtube);
  return `<details class="reread vid" open><summary>${esc(act.videoLabel || "La vidéo")}</summary>
    <div class="video"><iframe src="https://www.youtube-nocookie.com/embed/${id}?rel=0&hl=fr" title="${esc(act.videoTitle || "Vidéo")}"
      loading="lazy" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>
    <p class="small" style="margin:6px 0 0">La vidéo ne marche pas ? <a href="https://youtu.be/${id}" target="_blank" rel="noopener">Ouvre-la sur YouTube</a>.</p></details>`;
}
