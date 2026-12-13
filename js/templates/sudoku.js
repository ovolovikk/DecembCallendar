// Sudoku de Noël: 4×4 grid (2×2 boxes) with Christmas symbols instead of digits, or the digits themselves.
// Tap an empty cell, then a symbol (or drag the symbol onto the cell). Vérifier marks wrong cells,
// Indice fills one right cell (3 at most), Effacer clears the chosen cell, Recommencer resets. No timer.
// JSON: { grid: ["12_4", "_41_", ...], solution: ["1234", ...], symbols: [{ n: 1, emoji, label } | { n, icon, label }], rule }
import { el, esc } from "../lib/util.js";
import { say } from "../lib/speech.js";
import { dnd } from "../lib/dnd.js";
import { icon } from "../lib/salon.js";
import { confetti } from "../lib/confetti.js";

export default function sudoku(body, act, api) {
  return new Promise(done => {
    const N = act.solution.length;
    const sol = act.solution.map(r => [...r].map(Number));
    const given = act.grid.map(r => [...r].map(c => (/\d/.test(c) ? Number(c) : 0)));
    const sym = n => act.symbols.find(s => s.n === n);
    const bad = new Set();
    let cells = given.map(r => r.slice()), cur = null, digits = false, hints = 0, checks = 0, over = false;

    body.innerHTML = api.intro(act.intro) +
      (act.rule ? `<p class="sdk-rule">${esc(act.rule)}</p>` : "") +
      `<div class="sdk"><div class="sdk-grid" style="--n:${N}"></div>
        <div class="sdk-pal" aria-label="Les symboles"></div>
        <label class="sdk-dig"><input type="checkbox"> Avec des chiffres</label></div>`;
    const grid = body.querySelector(".sdk-grid"), pal = body.querySelector(".sdk-pal");
    const face = n => !n ? "" : digits ? String(n) : (sym(n).icon ? icon(sym(n).icon, 34) : `<span class="e">${esc(sym(n).emoji)}</span>`);
    const name = n => digits ? String(n) : sym(n).label;

    function draw() {
      grid.innerHTML = "";
      cells.forEach((row, r) => row.forEach((v, c) => {
        const fixed = given[r][c] !== 0;
        const b = el("button", "sdk-c" + (fixed ? " fixed" : "") + (bad.has(r + "," + c) ? " bad" : "") + (cur && cur[0] === r && cur[1] === c ? " cur" : ""), face(v));
        b.type = "button"; b.dataset.r = r; b.dataset.c = c;
        if (c % 2 === 1 && c < N - 1) b.classList.add("bx-r");
        if (r % 2 === 1 && r < N - 1) b.classList.add("bx-b");
        b.setAttribute("aria-label", `Ligne ${r + 1}, colonne ${c + 1} : ${v ? name(v) : "vide"}`);
        if (fixed) b.disabled = true;
        b.onclick = () => { if (over) return; cur = [r, c]; draw(); };
        grid.appendChild(b);
      }));
      pal.innerHTML = "";
      for (const s of act.symbols) {
        const b = el("button", "sdk-s", `${face(s.n)}<small>${esc(name(s.n))}</small>`);
        b.type = "button"; b.dataset.n = s.n;
        b.onclick = () => put(s.n);
        pal.appendChild(b);
      }
    }
    function put(n, at = cur) {
      if (over || !at || given[at[0]][at[1]]) { if (!at) ck.info("Touche d'abord une case vide."); return; }
      cells[at[0]][at[1]] = n; cur = at; bad.delete(at.join(",")); say(name(n)); ck.info("");
      draw();
      if (cells.every((row, r) => row.every((v, c) => v === sol[r][c]))) win();
    }
    dnd(body.querySelector(".sdk"), { item: ".sdk-s", zone: ".sdk-c:not(.fixed)", select: false,
      onDrop: (it, z) => put(Number(it.dataset.n), [Number(z.dataset.r), Number(z.dataset.c)]) });
    body.querySelector(".sdk-dig input").onchange = e => { digits = e.target.checked; draw(); };

    const ck = api.checker(body, {});
    const btn = (t, cls, f) => { const b = el("button", "btn " + cls, t); b.type = "button"; b.onclick = f; return b; };
    const bHint = btn("Indice", "ghost", () => {
      if (over || hints >= 3) return;
      const empty = [];
      cells.forEach((row, r) => row.forEach((v, c) => { if (v !== sol[r][c]) empty.push([r, c]); }));
      const [r, c] = empty[Math.floor(Math.random() * empty.length)];
      hints++; bHint.textContent = `Indice (${3 - hints})`; bHint.disabled = hints >= 3;
      given[r][c] = sol[r][c]; put(sol[r][c], [r, c]); cur = null; draw();
    });
    bHint.textContent = "Indice (3)";
    const bClear = btn("Effacer", "ghost", () => { if (cur && !given[cur[0]][cur[1]]) { cells[cur[0]][cur[1]] = 0; bad.delete(cur.join(",")); draw(); } });
    const bReset = btn("Recommencer", "ghost", () => { cells = given.map(r => r.slice()); cur = null; bad.clear(); ck.info(""); draw(); });
    const bCheck = btn("Vérifier", "gold", () => {
      if (over) return;
      let nbad = 0, empty = 0;
      grid.querySelectorAll(".sdk-c").forEach(b => {
        const r = +b.dataset.r, c = +b.dataset.c, v = cells[r][c];
        if (!v) empty++;
        else if (v !== sol[r][c]) { nbad++; bad.add(r + "," + c); b.classList.add("bad"); }
      });
      checks++;
      if (nbad) ck.bad(`✗ ${nbad === 1 ? "Une case n'est pas bonne" : `${nbad} cases ne sont pas bonnes`}.`);
      else ck.info(empty ? `Pour l'instant, c'est juste ! Encore ${empty} case${empty > 1 ? "s" : ""}.` : "");
    });
    ck.row.append(bHint, bClear, bReset, el("span", "spacer"), bCheck);

    function win() {
      over = true; cur = null; draw();
      grid.querySelectorAll(".sdk-c").forEach(b => { b.disabled = true; b.classList.add("ok"); });
      api.item(ck.wrong === 0 && hints === 0);
      ck.lock(); [bHint, bClear, bReset, bCheck].forEach(b => b.remove());
      ck.good("✓ Bravo ! Le sudoku de Noël est complet !");
      confetti();
      const go = btn("Continuer", "gold", () => done());
      ck.row.append(go); go.focus();
    }
    draw();
  });
}
