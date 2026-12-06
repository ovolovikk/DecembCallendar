// Sentence builder: tap the blocks in order (tap a placed block to take it back), then Vérifier.
// One right order: `blocks`; `extra` = wrong blocks mixed in. Blocks ending with an apostrophe join the next one without a space.
import { el, esc, shuffle, flash } from "./util.js";
import { say } from "./speech.js";

export const joinBlocks = bs => bs.reduce((s, b) => (s ? s + (/['’]$/.test(s) ? "" : " ") + b : b), "");

/** Renders into `parent`; resolves with true when right at the first try. `ck` = an api.checker. */
export function buildSentence(parent, { blocks, extra = [] }, ck) {
  return new Promise(res => {
    const pool = shuffle([...blocks, ...extra].map((t, k) => ({ t, k: String(k) })));
    const line = el("div", "bld-line"); line.setAttribute("aria-label", "Ta phrase");
    const tray = el("div", "tray bld-tray"); tray.setAttribute("aria-label", "Blocs");
    const row = el("div", "row");
    const undo = el("button", "btn ghost", "Effacer"); undo.type = "button";
    const check = el("button", "btn gold", "Vérifier"); check.type = "button";
    row.append(undo, el("span", "spacer"), check);
    parent.append(line, tray, row);
    let placed = [], wrong = 0, over = false;
    const draw = () => {
      line.innerHTML = placed.length ? "" : `<span class="bld-ph">Touche les blocs dans l'ordre…</span>`;
      placed.forEach(p => {
        const b = el("button", "chip bld-on", esc(p.t)); b.type = "button";
        b.onclick = () => { if (over) return; placed = placed.filter(x => x !== p); draw(); };
        line.append(b);
      });
      tray.innerHTML = "";
      pool.filter(p => !placed.includes(p)).forEach(p => {
        const b = el("button", "chip", esc(p.t)); b.type = "button"; b.dataset.k = p.k;
        b.onclick = () => { if (over) return; placed.push(p); draw(); };
        tray.append(b);
      });
      check.disabled = !placed.length;
    };
    undo.onclick = () => { if (!over) { placed = []; draw(); } };
    check.onclick = () => {
      const got = joinBlocks(placed.map(p => p.t)), want = joinBlocks(blocks);
      if (got === want) {
        over = true; undo.hidden = true; check.hidden = true;
        line.classList.add("ok"); say(want);
        ck.good("✓ Bravo, la phrase est juste !");
        res(wrong === 0);
      } else {
        wrong++; flash(line, "bad");
        const used = new Set(placed.map(p => p.t));
        ck.bad(extra.some(x => used.has(x)) ? "✗ Un des blocs ne va pas : regarde bien la grammaire." : placed.length < blocks.length ? "✗ Il manque des blocs." : "✗ Regarde bien l'ordre des mots.");
      }
    };
    // Solution (after 2 tries or in teacher mode): the right order.
    parent.showSolution = () => { const used = new Set(); placed = blocks.map(t => { const p = pool.find(x => x.t === t && !used.has(x)); used.add(p); return p; }); draw(); over = true; undo.hidden = true; check.hidden = true; line.classList.add("ok"); res(false); };
    draw();
  });
}
