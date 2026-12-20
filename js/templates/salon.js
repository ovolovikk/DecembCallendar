// T23 La maison en fête: decorate the living room freely, then follow the instructions (zone + number checked).
// Tap a decoration in the tray, then a spot in the room (or drag it there). Tap a decoration in the room to take it off.
// "scene": "buche" = the Yule log (day 21) instead of the living room.
// JSON: stickers [{ kind, word }], rounds [{ instruction, item, zones: [...], count? }] — count = exactly that many in those zones (default 1);
// atLeast = that many or more; partial = message when there are too few. The right places light up only after a mistake.
import { el, esc, shuffle, toast, flash } from "../lib/util.js";
import { say } from "../lib/speech.js";
import { dnd } from "../lib/dnd.js";
import * as room from "../lib/salon.js";
import * as buche from "../lib/buche.js";
import { downloadSvgPng } from "../lib/scenes.js";
import { confetti } from "../lib/confetti.js";

export default function salonTask(body, act, api) {
  const { icon, SLOTS, ZONES, slotById, VB } = act.scene === "buche" ? buche : room;
  const picture = act.scene === "buche" ? buche.scene : room.salon;
  return new Promise(done => {
    const tray = shuffle(act.stickers);
    let placed = {}, mode = act.free === false ? "rules" : "free", ri = 0, solved = false, sel = null, showZone = false;

    body.innerHTML = api.intro(act.intro);
    const instr = el("p", "instruction"); body.appendChild(instr);
    const box = el("div", "sap sal");
    const scene = el("div", "scene-wrap sal-scene");
    const strip = el("div", "sap-tray"); strip.setAttribute("aria-label", "Les décorations");
    box.append(scene, strip); body.appendChild(box);
    const name = el("p", "sap-name"); name.setAttribute("aria-live", "polite"); body.appendChild(name);
    const row = el("div", "row");
    const clear = el("button", "btn ghost", "Tout enlever"); clear.type = "button";
    const next = el("button", "btn gold", act.freeDone || "Passer aux consignes"); next.type = "button";
    const check = el("button", "btn gold", "Vérifier"); check.type = "button";
    row.append(clear, el("span", "spacer"), next, check); body.appendChild(row);
    const ck = api.checker(body, { onSolution: () => solve() });
    const wordOf = k => tray.find(s => s.kind === k)?.word || k;

    function draw() {
      scene.innerHTML = picture(placed);
      scene.classList.toggle("picking", !!sel);
      for (const s of SLOTS) {
        const v = placed[s.id], target = showZone && mode === "rules" && !solved && round().zones.includes(s.zone);
        // Layer slots (icing sugar) appear only when they are useful.
        if (s.only ? !(sel === s.only || (!sel && v) || target) : !v && own(sel).length) continue;
        const b = el("button", "sal-slot" + (v ? " full" : "") + (target ? " target" : "")); b.type = "button"; b.dataset.slot = s.id; b.dataset.zone = s.zone;
        b.style.left = (s.x / VB[2] * 100) + "%"; b.style.top = (s.y / VB[3] * 100) + "%";
        b.setAttribute("aria-label", v ? `${wordOf(v)} : ${ZONES[s.zone].label} (toucher pour enlever)` : ZONES[s.zone].label);
        scene.appendChild(b);
      }
      strip.innerHTML = "";
      for (const s of tray) {
        const n = Object.values(placed).filter(k => k === s.kind).length;
        const b = el("button", "sticker dnd-item" + (n ? " on" : "") + (sel === s.kind ? " sel" : ""), icon(s.kind) + `<span>${esc(s.word)}</span>${n > 1 ? `<b class="sal-n">×${n}</b>` : ""}`);
        b.type = "button"; b.dataset.key = s.kind;
        b.setAttribute("aria-pressed", String(sel === s.kind));
        strip.appendChild(b);
      }
    }
    const own = kind => kind ? SLOTS.filter(s => s.only === kind) : [];
    const show = w => { name.textContent = w; say(w); };
    function put(kind, slotId) {
      if (solved) return;
      if (!slotId) { sel = sel === kind ? null : kind; draw(); if (sel) show(wordOf(kind)); return; }
      // Dropped on a slot of another layer: take the nearest one that fits.
      const at = slotById(slotId), fit = own(kind).length ? own(kind) : SLOTS.filter(s => !s.only);
      if (!fit.includes(at)) slotId = fit.slice().sort((a, b) => Math.hypot(a.x - at.x, a.y - at.y) - Math.hypot(b.x - at.x, b.y - at.y))[0].id;
      placed[slotId] = kind; show(wordOf(kind)); sel = null; draw();
    }
    strip.addEventListener("click", e => {
      const b = e.target.closest(".sticker");
      if (b && !b.dataset.dragged) put(b.dataset.key);
    }, { signal: api.signal });
    scene.addEventListener("click", e => {
      const b = e.target.closest(".sal-slot"); if (!b || solved) return;
      if (sel) return put(sel, b.dataset.slot);
      if (placed[b.dataset.slot]) { delete placed[b.dataset.slot]; name.textContent = ""; draw(); }
      else name.textContent = "Choisis d'abord une décoration en bas.";
    }, { signal: api.signal });
    dnd(box, {
      signal: api.signal, select: false, zone: ".sal-slot",
      onDrop: (it, z) => put(it.dataset.key, z.dataset.slot),
    });
    clear.onclick = () => { if (solved) return; placed = {}; sel = null; name.textContent = ""; draw(); };

    /* ---- instructions ---- */
    const round = () => act.rounds[ri];
    const count = (r, zones = r.zones) => Object.entries(placed).filter(([id, k]) => k === r.item && zones.includes(slotById(id).zone)).length;
    function wrongMsg(r) {
      const n = count(r), want = r.count || r.atLeast || 1;
      if (r.atLeast && n >= want) return null;
      if (n && n < want && r.partial) return r.partial;
      if (n === want) return null;
      if (n) return `Compte bien : il en faut ${want}${n > want ? ", pas plus" : ""}.`;
      if (Object.values(placed).includes(r.item)) return "Regarde bien où tu l'as mis.";
      return "Relis bien la consigne : quelle décoration ?";
    }
    function showMode() {
      solved = false; showZone = false; draw(); ck.reset(mode === "rules" ? round().hint : act.hint);
      next.hidden = mode !== "free"; check.hidden = mode !== "rules"; clear.hidden = false;
      if (mode === "free") instr.innerHTML = `<span class="small">Libre</span><br>${esc(act.freeText || "Décore le salon comme tu veux !")}`;
      else {
        instr.innerHTML = `<span class="small">Consigne ${ri + 1} / ${act.rounds.length}</span><br>${esc(round().instruction)}`;
        say(round().instruction);
      }
    }
    next.onclick = () => { mode = "rules"; placed = {}; sel = null; name.textContent = ""; draw(); showMode(); };
    check.onclick = () => {
      const m = wrongMsg(round());
      if (m) { showZone = true; draw(); flash(scene); ck.bad("✗ " + m); } else win(false);
    };
    function solve() {
      const r = round(), want = r.count || r.atLeast || 1;
      const mine = Object.keys(placed).filter(id => placed[id] === r.item && r.zones.includes(slotById(id).zone));
      if (!r.atLeast) mine.slice(want).forEach(id => delete placed[id]);
      const free = SLOTS.filter(s => r.zones.includes(s.zone) && placed[s.id] !== r.item);
      for (let n = count(r); n < want && free.length; n++) placed[free.shift().id] = r.item;
      draw(); win(true);
    }
    function win(asSolution) {
      solved = true; draw(); check.hidden = true; clear.hidden = true; ck.lock();
      api.item(!asSolution && ck.wrong === 0);
      ck.good(asSolution ? "Voilà la solution." : "✓ Bravo, c'est exactement ça !");
      const last = ri === act.rounds.length - 1;
      const go = el("button", "btn gold", last ? "Continuer" : "Consigne suivante"); go.type = "button";
      const gr = el("div", "row"); gr.append(el("span", "spacer"));
      if (last) {
        confetti();
        const keep = el("button", "btn ghost", act.keepLabel || "Garde ton salon"); keep.type = "button";
        keep.onclick = async () => {
          try { await downloadSvgPng(scene.querySelector("svg"), act.file || "mon-salon.png"); }
          catch { toast("Impossible d'enregistrer ici. Fais une capture d'écran !"); }
        };
        gr.prepend(keep);
      }
      gr.append(go); body.appendChild(gr); go.focus();
      go.onclick = () => { gr.remove(); if (last) done(); else { ri++; showMode(); } };
    }
    showMode();
  });
}
