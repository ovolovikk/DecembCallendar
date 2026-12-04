// T23 Décore ton sapin: free decorating, then instructions checked one by one (place + number).
// Decorations: tap one in the tray, then a ring on a branch (or drag it there). The star, the garland,
// the lights and the carpet have one place only: a tap puts them there, a second tap takes them off.
import { el, esc, shuffle, toast, flash } from "../lib/util.js";
import { say } from "../lib/speech.js";
import { dnd } from "../lib/dnd.js";
import { sapin, ornIcon, HOOKS, hookById, placeOf } from "../lib/sapin.js";
import { downloadSvgPng } from "../lib/scenes.js";
import { confetti } from "../lib/confetti.js";

const ROW = { haut: "en haut", milieu: "au milieu", bas: "en bas" };
const SIDE = { gauche: "à gauche", centre: "au centre", droite: "à droite" };

export default function sapinTask(body, act, api) {
  return new Promise(done => {
    const tray = shuffle(act.stickers).map(s => ({ ...s, key: s.kind + (s.color ? ":" + s.color : "") }));
    const empty = () => ({ hooks: {}, around: [] });
    let tree = empty(), mode = act.free === false ? "rules" : "free", ri = 0, solved = false, sel = null;

    body.innerHTML = api.intro(act.intro);
    const instr = el("p", "instruction"); body.appendChild(instr);
    const box = el("div", "sap");
    const scene = el("div", "scene-wrap sap-scene"); scene.setAttribute("aria-label", "Le sapin");
    const strip = el("div", "sap-tray"); strip.setAttribute("aria-label", "Les décorations");
    box.append(scene, strip); body.appendChild(box);
    const name = el("p", "sap-name"); name.setAttribute("aria-live", "polite"); body.appendChild(name);
    const row = el("div", "row");
    const clear = el("button", "btn ghost", "Tout enlever"); clear.type = "button";
    const next = el("button", "btn gold", act.freeDone || "Passer aux consignes"); next.type = "button";
    const check = el("button", "btn gold", "Vérifier"); check.type = "button";
    row.append(clear, el("span", "spacer"), next, check); body.appendChild(row);
    const ck = api.checker(body, { onSolution: () => solve() });

    const wordOf = key => tray.find(s => s.key === key)?.word || key;
    const isOn = s => placeOf(s.kind) === "top" ? tree.top === s.kind : placeOf(s.kind) === "foot" ? tree.foot === s.kind
      : placeOf(s.kind) === "around" ? tree.around.includes(s.kind) : Object.values(tree.hooks).includes(s.key);

    function draw() {
      scene.innerHTML = sapin(tree);
      scene.classList.toggle("picking", !!sel);
      for (const h of HOOKS) {
        const v = tree.hooks[h.id];
        const b = el("button", "sap-hook" + (v ? " full" : "")); b.type = "button"; b.dataset.hook = h.id;
        b.style.left = (h.x / 3) + "%"; b.style.top = ((h.y + 13) / 3.8) + "%";
        b.setAttribute("aria-label", v ? `${wordOf(v)}, ${ROW[h.row]} ${SIDE[h.side]} (toucher pour enlever)` : `Branche ${ROW[h.row]} ${SIDE[h.side]}`);
        scene.appendChild(b);
      }
      strip.innerHTML = "";
      for (const s of tray) {
        const b = el("button", "sticker dnd-item" + (isOn(s) ? " on" : "") + (sel === s.key ? " sel" : ""), ornIcon(s.kind, s.color) + `<span>${esc(s.word)}</span>`);
        b.type = "button"; b.dataset.key = s.key;
        b.setAttribute("aria-pressed", String(sel === s.key));
        strip.appendChild(b);
      }
    }
    const show = word => { name.textContent = word; say(word); };

    // Put a decoration on the tree (hook: which ring, for the hanging ones).
    function put(key, hookId) {
      if (solved) return;
      const s = tray.find(x => x.key === key); if (!s) return;
      const where = placeOf(s.kind);
      if (where === "top" || where === "foot") {
        if (tree[where] === s.kind) delete tree[where]; else { tree[where] = s.kind; show(s.word); }
      } else if (where === "around") {
        if (tree.around.includes(s.kind)) tree.around = tree.around.filter(k => k !== s.kind);
        else { tree.around.push(s.kind); show(s.word); }
      } else {
        if (!hookId) { sel = sel === key ? null : key; draw(); if (sel) name.textContent = "Touche un rond sur une branche."; return; }
        tree.hooks[hookId] = key; show(s.word);
      }
      sel = null; draw();
    }
    strip.addEventListener("click", e => {
      const b = e.target.closest(".sticker");
      if (b && !b.dataset.dragged) put(b.dataset.key);
    }, { signal: api.signal });
    scene.addEventListener("click", e => {
      const b = e.target.closest(".sap-hook"); if (!b || solved) return;
      if (sel) return put(sel, b.dataset.hook);
      const v = tree.hooks[b.dataset.hook];
      if (v) { delete tree.hooks[b.dataset.hook]; name.textContent = ""; draw(); }
      else name.textContent = "Choisis d'abord une décoration.";
    }, { signal: api.signal });
    dnd(box, {
      signal: api.signal, select: false, zone: ".sap-hook, .sap-scene",
      onDrop: (it, z) => {
        const key = it.dataset.key, s = tray.find(x => x.key === key);
        if (placeOf(s.kind) !== "hook") return put(key);
        if (z.dataset.hook) return put(key, z.dataset.hook);
        name.textContent = "Accroche-la sur un rond, sur une branche.";
      },
    });
    clear.onclick = () => { if (solved) return; tree = empty(); sel = null; name.textContent = ""; draw(); };

    /* ---- instructions ---- */
    const round = () => act.rounds[ri];
    function match(r) {
      const at = r.at;
      if (at === "top" || at === "foot") return tree[at] === r.item ? 1 : 0;
      if (at === "around") return tree.around.includes(r.item) ? 1 : 0;
      return Object.entries(tree.hooks).filter(([id, v]) => {
        const [k, c] = v.split(":"), h = hookById(id);
        return k === r.item && (!r.color || c === r.color) && (!at || h.side === at || h.row === at);
      }).length;
    }
    const wrongMsg = r => {
      const n = match(r), want = r.count || 1;
      if (r.count && n && n !== want) return `Compte bien : il en faut ${want}.`;
      if (n) return null;
      const anywhere = match({ ...r, at: null, color: r.color });
      if (r.at && placeOf(r.item) === "hook" && anywhere) return "Regarde bien à quel endroit.";
      return "Relis bien la consigne.";
    };
    const ok = r => r.count ? match(r) === r.count : match(r) >= 1;

    function showMode() {
      solved = false; ck.reset(mode === "rules" ? round().hint : act.hint);
      next.hidden = mode !== "free"; check.hidden = mode !== "rules"; clear.hidden = false;
      if (mode === "free") {
        instr.innerHTML = `<span class="small">Libre</span><br>${esc(act.freeText || "Décore le sapin comme tu veux !")}`;
      } else {
        instr.innerHTML = `<span class="small">Consigne ${ri + 1} / ${act.rounds.length}</span><br>${esc(round().instruction)}`;
        say(round().instruction);
      }
    }
    next.onclick = () => { mode = "rules"; tree = empty(); sel = null; name.textContent = ""; draw(); showMode(); };
    check.onclick = () => {
      const m = wrongMsg(round());
      if (m) { flash(scene); ck.bad("✗ " + m); } else win(false);
    };
    function solve() {
      const r = round(), want = r.count || 1, key = r.item + (r.color ? ":" + r.color : "");
      if (placeOf(r.item) !== "hook") put(key);
      else {
        // Take off the extra ones, then hang the missing ones on free rings that fit.
        let have = Object.entries(tree.hooks).filter(([id, v]) => v === key && (!r.at || hookById(id).side === r.at || hookById(id).row === r.at));
        have.slice(want).forEach(([id]) => delete tree.hooks[id]);
        const fits = HOOKS.filter(h => !tree.hooks[h.id] && (!r.at || h.side === r.at || h.row === r.at));
        for (let i = have.length; i < want && fits.length; i++) tree.hooks[fits.shift().id] = key;
        draw();
      }
      if (!ok(r)) { const h = HOOKS.find(h => !r.at || h.side === r.at || h.row === r.at); tree.hooks[h.id] = key; draw(); }
      win(true);
    }
    function win(asSolution) {
      solved = true; check.hidden = true; clear.hidden = true; ck.lock();
      api.item(!asSolution && ck.wrong === 0);
      ck.good(asSolution ? "Voilà la solution." : "✓ Bravo, c'est exactement ça !");
      const last = ri === act.rounds.length - 1;
      const go = el("button", "btn gold", last ? "Continuer" : "Consigne suivante"); go.type = "button";
      const gr = el("div", "row"); gr.append(el("span", "spacer"));
      if (last) {
        scene.classList.add("alive", "done"); confetti();
        const keep = el("button", "btn ghost", act.keepLabel || "Garde ton sapin"); keep.type = "button";
        keep.onclick = async () => {
          try { await downloadSvgPng(scene.querySelector("svg"), "mon-sapin.png"); }
          catch { toast("Impossible d'enregistrer ici. Fais une capture d'écran !"); }
        };
        gr.prepend(keep);
      }
      gr.append(go); body.appendChild(gr); go.focus();
      go.onclick = () => { gr.remove(); if (last) done(); else { ri++; showMode(); } };
    }

    draw(); showMode();
  });
}
