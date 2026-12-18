// Mots croisés: grid (rows, "." = empty) + words [{answer, display, clue, ua, icon?, row, col (1-based), dir: across|down, day?}].
// Letters A–Z only (screen AZERTY keyboard + physical keyboard). Vérifier marks wrong letters (colour + ✗),
// Indice opens one letter of the chosen word (3 in all), Révéler le mot, Recommencer. Numbers come from word starts.
// "uaOpen": UA under each clue from the start (A2); otherwise a "Traduire" button per clue (B2).
import { el, esc } from "../lib/util.js";
import { say } from "../lib/speech.js";
import { confetti } from "../lib/confetti.js";

const KEYS = ["AZERTYUIOP", "QSDFGHJKLM", "WXCVBN"];

export default function crossword(body, act, api) {
  return new Promise(done => {
    const H = act.grid.length, W = Math.max(...act.grid.map(r => r.length));
    const cells = new Map(); // "r,c" -> { r, c, ch, words: [] }
    const k = (r, c) => r + "," + c;
    const words = act.words.map((w, i) => {
      const dr = w.dir === "down" ? 1 : 0, dc = dr ? 0 : 1, list = [];
      for (let j = 0; j < w.answer.length; j++) {
        const r = w.row - 1 + dr * j, c = w.col - 1 + dc * j;
        if (!cells.has(k(r, c))) cells.set(k(r, c), { r, c, ch: act.grid[r][c], words: [] });
        cells.get(k(r, c)).words.push(i);
        list.push(k(r, c));
      }
      return { ...w, i, list };
    });
    // Numbers by word starts, row by row.
    const starts = [...new Set(words.map(w => w.list[0]))].sort((a, b) => {
      const [ra, ca] = a.split(",").map(Number), [rb, cb] = b.split(",").map(Number);
      return ra - rb || ca - cb;
    });
    words.forEach(w => w.n = starts.indexOf(w.list[0]) + 1);
    const order = [...words].sort((a, b) => (a.dir === "down") - (b.dir === "down") || a.n - b.n);

    const ans = {}, solved = new Set(), graded = new Set(), helped = new Set();
    let hints = 3, cur = order[0].i, pos = order[0].list[0];

    const clueHtml = w => `<li data-w="${w.i}"><button type="button" class="cw-clue"><b>${w.n}.</b> ${w.icon ? `<span aria-hidden="true">${esc(w.icon)}</span> ` : ""}${esc(w.clue)}${api.teacher && w.day ? ` <i class="cw-day">(jour ${w.day})</i>` : ""}</button>
      <span class="cw-sol"></span>${w.ua ? (act.uaOpen ? `<span class="cw-ua">${esc(w.ua)}</span>` : `<button type="button" class="link-btn cw-tr">Traduire</button><span class="cw-ua" hidden>${esc(w.ua)}</span>`) : ""}</li>`;
    body.innerHTML = api.intro(act.intro) +
      `<div class="cw-wrap"><div class="cw-grid" style="--cw:clamp(24px, calc((min(100vw, 680px) - 64px) / ${W} - 2px), 34px); grid-template-columns:repeat(${W}, var(--cw))" role="grid" aria-label="Grille de mots croisés"></div></div>
       <p class="cw-now" id="now" aria-live="polite"></p>
       <div class="cw-kb">${KEYS.map(r => `<div>${[...r].map(ch => `<button type="button" data-k="${ch}">${ch}</button>`).join("")}${r === "WXCVBN" ? `<button type="button" data-k="⌫" aria-label="Effacer la lettre" class="wide">⌫</button>` : ""}</div>`).join("")}</div>
       <div class="row cw-tools"><button class="btn ghost" id="chk" type="button">Vérifier</button>
         <button class="btn ghost" id="hint" type="button">Indice (3)</button>
         <button class="btn ghost" id="rev" type="button">Révéler le mot</button>
         <button class="btn ghost" id="clr" type="button">Recommencer</button></div>
       <div class="cw-clues"><div><h4>Horizontalement</h4><ol>${order.filter(w => w.dir !== "down").map(clueHtml).join("")}</ol></div>
         <div><h4>Verticalement</h4><ol>${order.filter(w => w.dir === "down").map(clueHtml).join("")}</ol></div></div>
       <div class="row" id="end" hidden><p class="cw-bravo">Bravo ! Tu as trouvé tous les mots.</p><span class="spacer"></span><button class="btn gold" id="ok" type="button">Continuer</button></div>`;
    const $ = s => body.querySelector(s);
    const grid = $(".cw-grid");
    const nodes = new Map();
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
      const cell = cells.get(k(r, c));
      if (!cell) { grid.appendChild(el("div", "cw-x")); continue; }
      const b = el("button", "cw-c");
      b.type = "button"; b.dataset.k = k(r, c);
      b.setAttribute("aria-label", `Ligne ${r + 1}, colonne ${c + 1}`);
      const num = starts.indexOf(k(r, c));
      b.innerHTML = (num >= 0 ? `<span class="n">${num + 1}</span>` : "") + `<span class="l"></span>`;
      b.onclick = () => {
        if (pos === b.dataset.k && cell.words.length > 1) cur = cell.words.find(w => w !== cur) ?? cur;
        else if (!cell.words.includes(cur)) cur = cell.words[0];
        pos = b.dataset.k; paint();
      };
      grid.appendChild(b); nodes.set(k(r, c), b);
    }

    const paint = () => {
      const w = words[cur];
      for (const [key, b] of nodes) {
        b.classList.toggle("in", w.list.includes(key));
        b.classList.toggle("cur", key === pos);
        b.querySelector(".l").textContent = ans[key] || "";
      }
      body.querySelectorAll(".cw-clues li").forEach(li => li.classList.toggle("on", +li.dataset.w === cur));
      $("#now").innerHTML = `<b>${w.n} ${w.dir === "down" ? "↓" : "→"}</b> ${esc(w.clue)}${act.uaOpen && w.ua ? ` <span class="cw-ua">${esc(w.ua)}</span>` : ""}`;
      $("#hint").textContent = `Indice (${hints})`;
      $("#hint").disabled = !hints || solved.has(cur);
      $("#rev").disabled = solved.has(cur);
      const nb = nodes.get(pos);
      if (nb) { nb.focus({ preventScroll: true }); const wr = $(".cw-wrap"), l = nb.offsetLeft - wr.scrollLeft; if (l < 0 || l + nb.offsetWidth > wr.clientWidth) wr.scrollLeft = nb.offsetLeft - wr.clientWidth / 2; }
    };
    const check = () => {
      for (const w of words) {
        if (solved.has(w.i) || !w.list.every(key => ans[key] === cells.get(key).ch)) continue;
        solved.add(w.i);
        if (!graded.has(w.i)) { graded.add(w.i); api.item(!helped.has(w.i)); }
        w.list.forEach(key => nodes.get(key).classList.add("ok"));
        const li = body.querySelector(`.cw-clues li[data-w="${w.i}"]`);
        li.classList.add("done");
        li.querySelector(".cw-sol").innerHTML = `<b>${esc(w.display)}</b> <button type="button" class="link-btn cw-say" aria-label="Écouter ${esc(w.display)}">🔊</button>`;
        li.querySelector(".cw-say").onclick = () => say(w.display, true);
        say(w.display);
      }
      if (solved.size === words.length) {
        $("#end").hidden = false; $(".cw-kb").hidden = true; $(".cw-tools").hidden = true;
        $("#now").textContent = "";
        confetti(); $("#end").scrollIntoView({ block: "nearest", behavior: "smooth" });
      }
    };
    const step = d => {
      const w = words[cur], i = w.list.indexOf(pos) + d;
      if (i >= 0 && i < w.list.length) pos = w.list[i];
    };
    const type = ch => {
      if (solved.size === words.length) return;
      if (ch === "⌫") {
        if (!ans[pos]) step(-1);
        if (!words.filter(w => solved.has(w.i)).some(w => w.list.includes(pos))) delete ans[pos];
      } else {
        if (!words.filter(w => solved.has(w.i)).some(w => w.list.includes(pos))) ans[pos] = ch;
        step(1);
      }
      nodes.forEach(b => b.classList.remove("bad"));
      paint(); check();
    };
    const move = (dr, dc) => {
      let [r, c] = pos.split(",").map(Number);
      for (let s = 0; s < Math.max(W, H); s++) {
        r += dr; c += dc;
        if (r < 0 || c < 0 || r >= H || c >= W) return;
        const cell = cells.get(k(r, c));
        if (cell) {
          pos = k(r, c);
          if (!cell.words.includes(cur)) cur = cell.words.find(i => (words[i].dir === "down") === (dr !== 0)) ?? cell.words[0];
          paint(); return;
        }
      }
    };
    const nextWord = d => {
      const i = order.findIndex(w => w.i === cur);
      const w = order[(i + d + order.length) % order.length];
      cur = w.i; pos = w.list.find(key => !ans[key]) || w.list[0]; paint();
    };
    const onKey = e => {
      if (!body.isConnected) { document.removeEventListener("keydown", onKey); return; }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^[a-z]$/i.test(e.key)) { e.preventDefault(); type(e.key.toUpperCase()); }
      else if (e.key === "Backspace") { e.preventDefault(); type("⌫"); }
      else if (e.key === "Tab") { e.preventDefault(); nextWord(e.shiftKey ? -1 : 1); }
      else if (e.key.startsWith("Arrow")) {
        e.preventDefault();
        ({ ArrowUp: () => move(-1, 0), ArrowDown: () => move(1, 0), ArrowLeft: () => move(0, -1), ArrowRight: () => move(0, 1) })[e.key]();
      }
    };
    document.addEventListener("keydown", onKey);
    body.querySelectorAll(".cw-kb button").forEach(b => b.onclick = () => type(b.dataset.k));
    body.querySelectorAll(".cw-clues li").forEach(li => {
      li.querySelector(".cw-clue").onclick = () => { cur = +li.dataset.w; pos = words[cur].list[0]; paint(); grid.scrollIntoView({ block: "nearest", behavior: "smooth" }); };
      const tr = li.querySelector(".cw-tr");
      if (tr) tr.onclick = () => { const u = li.querySelector(".cw-ua"); u.hidden = !u.hidden; tr.textContent = u.hidden ? "Traduire" : "Masquer"; };
    });
    $("#chk").onclick = () => {
      let bad = 0;
      for (const [key, b] of nodes) { const x = ans[key] && ans[key] !== cells.get(key).ch; b.classList.toggle("bad", !!x); bad += x ? 1 : 0; }
      $("#now").innerHTML = bad ? `✗ ${bad} lettre${bad > 1 ? "s" : ""} à corriger (en rouge).` : "✓ Pas d'erreur pour l'instant !";
    };
    $("#hint").onclick = () => {
      const w = words[cur], key = w.list.find(x => ans[x] !== cells.get(x).ch);
      if (!key || !hints) return;
      hints--; helped.add(cur); ans[key] = cells.get(key).ch; nodes.get(key).classList.add("given"); pos = key;
      paint(); check();
    };
    $("#rev").onclick = () => {
      const w = words[cur];
      helped.add(cur); w.list.forEach(key => { ans[key] = cells.get(key).ch; nodes.get(key).classList.add("given"); });
      paint(); check();
    };
    $("#clr").onclick = () => {
      for (const key in ans) delete ans[key];
      solved.clear(); hints = 3;
      nodes.forEach(b => b.classList.remove("ok", "bad", "given"));
      body.querySelectorAll(".cw-clues li").forEach(li => { li.classList.remove("done"); li.querySelector(".cw-sol").innerHTML = ""; });
      cur = order[0].i; pos = order[0].list[0]; paint();
    };
    $("#ok").onclick = () => { document.removeEventListener("keydown", onKey); done(); };
    paint();
  });
}
