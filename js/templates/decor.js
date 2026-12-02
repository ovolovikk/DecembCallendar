// T23 Décore (snowman): pick a colour, tap or drag stickers onto the scene, follow instructions round by round.
import { el, esc, flash, toast, shuffle } from "../lib/util.js";
import { say } from "../lib/speech.js";
import { dnd } from "../lib/dnd.js";
import { snowman, pieceIcon, COLORS, COLORABLE, slotOf, downloadSvgPng } from "../lib/scenes.js";
import { confetti } from "../lib/confetti.js";

export default function decor(body, act, api) {
  return new Promise(done => {
    const placed = { ...(act.base || {}) };
    // Random order of colours and clothes for every student (fixed for this play, so nothing jumps).
    const colors = shuffle(act.colors || ["rouge", "bleu", "vert", "noir", "orange", "jaune"]);
    const tray = shuffle(act.stickers);
    let color = colors[0], ri = 0, solved = false;

    body.innerHTML = api.intro(act.intro);
    const instr = el("p", "instruction"); body.appendChild(instr);
    const box = el("div", "decor");
    const scene = el("div", "scene-wrap dnd-zone"); scene.setAttribute("aria-label", "Le bonhomme de neige");
    const side = el("div", "decor-side");
    const sw = el("div", "colors", `<span class="small">Couleur :</span>`);
    colors.forEach(name => {
      const b = el("button", "sw"); b.type = "button"; b.style.background = COLORS[name];
      b.setAttribute("aria-label", name); b.setAttribute("aria-pressed", String(name === color)); b.dataset.c = name;
      b.onclick = () => { color = name; sw.querySelectorAll(".sw").forEach(x => x.setAttribute("aria-pressed", String(x === b))); say(name); drawStickers(); };
      sw.appendChild(b);
    });
    const stickers = el("div", "stickers");
    side.append(sw, stickers);
    box.append(scene, side);
    body.appendChild(box);

    const drawScene = () => { scene.innerHTML = snowman(placed); };
    const drawStickers = () => {
      stickers.innerHTML = "";
      for (const s of tray) {
        const on = placed[s.piece] != null;
        const b = el("button", "sticker dnd-item" + (on ? " on" : ""), pieceIcon(s.piece, !COLORABLE.has(s.piece) ? "" : on ? placed[s.piece] : color) + `<span>${esc(s.word)}</span>`);
        b.type = "button"; b.dataset.piece = s.piece;
        b.setAttribute("aria-label", `${s.word}${on ? ", placé" : ""}`);
        stickers.appendChild(b);
      }
    };
    const put = (piece) => {
      if (solved) return;
      const s = act.stickers.find(x => x.piece === piece);
      const col = COLORABLE.has(piece) ? color : true;
      if (placed[piece] === col) { delete placed[piece]; }
      else {
        for (const k of Object.keys(placed)) if (k !== piece && slotOf(k) === slotOf(piece)) delete placed[k];
        placed[piece] = col;
        say(s.word + (COLORABLE.has(piece) ? " " + color : ""));
      }
      drawScene(); drawStickers();
    };
    stickers.addEventListener("click", e => {
      const b = e.target.closest(".sticker");
      if (b && !b.dataset.dragged) put(b.dataset.piece);
    }, { signal: api.signal });
    dnd(box, { signal: api.signal, select: false, zone: ".scene-wrap", onDrop: it => put(it.dataset.piece) });

    const row = el("div", "row");
    const check = el("button", "btn gold", "Vérifier"); check.type = "button";
    const clear = el("button", "btn ghost", "Tout enlever"); clear.type = "button";
    row.append(clear, el("span", "spacer"), check);
    body.appendChild(row);
    const ck = api.checker(body, { onSolution: () => solve() });
    clear.onclick = () => {
      if (solved) return;
      for (const k of Object.keys(placed)) delete placed[k];
      Object.assign(placed, act.base || {}); drawScene(); drawStickers();
    };

    const round = () => act.rounds[ri];
    const showRound = () => {
      solved = false; check.hidden = false; clear.hidden = false;
      instr.innerHTML = `<span class="small">Mission ${ri + 1} / ${act.rounds.length}</span><br>${esc(round().instruction)}`;
      say(round().instruction);
      ck.reset(round().hint);
    };
    const missing = () => {
      const req = round().require;
      if (req.some(r => placed[r.piece] == null)) return "Il manque quelque chose. Relis la mission.";
      if (req.some(r => r.color && placed[r.piece] !== r.color)) return "Regarde bien les couleurs.";
      return null;
    };
    const win = asSolution => {
      solved = true; check.hidden = true; clear.hidden = true; ck.lock();
      api.item(!asSolution && ck.wrong === 0);
      ck.good(asSolution ? "Voilà la solution." : "✓ Bravo, c'est exactement ça !");
      const last = ri === act.rounds.length - 1;
      const go = el("button", "btn gold", last ? "Continuer" : "Mission suivante"); go.type = "button";
      const gr = el("div", "row"); gr.append(el("span", "spacer"));
      if (last) {
        scene.querySelector(".sm")?.classList.add("alive");
        confetti();
        if (act.keep !== false) {
          const keep = el("button", "btn ghost", act.keepLabel || "Garde ton bonhomme"); keep.type = "button";
          keep.onclick = async () => {
            try { await downloadSvgPng(scene.querySelector("svg"), "mon-bonhomme.png"); }
            catch (e) { toast("Impossible d'enregistrer ici. Fais une capture d'écran !"); }
          };
          gr.prepend(keep);
        }
      }
      gr.append(go); body.appendChild(gr); go.focus();
      go.onclick = () => { gr.remove(); if (last) done(); else { ri++; showRound(); } };
    };
    const solve = () => {
      for (const r of round().require) {
        for (const k of Object.keys(placed)) if (k !== r.piece && slotOf(k) === slotOf(r.piece)) delete placed[k];
        placed[r.piece] = r.color || (COLORABLE.has(r.piece) ? (placed[r.piece] && placed[r.piece] !== true ? placed[r.piece] : colors[0]) : true);
      }
      drawScene(); drawStickers(); win(true);
    };
    check.onclick = () => {
      const m = missing();
      if (m) { flash(scene); ck.bad("✗ " + m); }
      else win(false);
    };
    drawScene(); drawStickers(); showRound();
  });
}
