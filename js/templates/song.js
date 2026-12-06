// Song: listen (Écouter / Répéter / Plus lent), then fill the gaps in the lyrics.
// Round 1: listen without the text, look at the words to catch. Round 2: the text with gaps.
// "mode": "select" → a drop-down per gap; "type" → type the word or tap one of the options.
// Lyrics: "lyrics" (text) or "lyricsFile" (plain .txt next to the day file). Each gap = first whole-word match of gaps[].word.
// gaps: [{ word, options: [other choices], note?, ua? }]. clip: [start, end] in seconds (the part shown).
import { el, esc, shuffle, flash } from "../lib/util.js";

import { norm, markGaps } from "../lib/lyrics.js";

export default async function song(body, act, api) {
  const text = act.lyrics ?? await fetch(api.asset(act.lyricsFile)).then(r => (r.ok ? r.text() : Promise.reject(new Error("lyrics"))));
  return new Promise(done => {
    const gaps = act.gaps;
    const { lines, found } = markGaps(text, gaps);
    const [from, to] = act.clip || [0, Infinity];

    /* ---- player ---- */
    const audio = new Audio(api.asset(act.audio)); audio.preload = "auto";
    api.signal.addEventListener("abort", () => audio.pause());
    const player = el("div", "song-player",
      `<button class="btn gold" type="button" data-a="play">▶ Écouter</button>
       <button class="btn ghost" type="button" data-a="back">↺ Répéter</button>
       <button class="btn ghost" type="button" data-a="slow" aria-pressed="false">🐢 Plus lent</button>
       <div class="song-bar" aria-hidden="true"><i></i></div>`);
    const playBtn = player.querySelector('[data-a="play"]'), slowBtn = player.querySelector('[data-a="slow"]'), bar = player.querySelector(".song-bar i");
    const len = () => Math.min(to, audio.duration || to) - from;
    const sync = () => { playBtn.textContent = audio.paused ? "▶ Écouter" : "⏸ Pause"; };
    audio.addEventListener("play", sync); audio.addEventListener("pause", sync);
    audio.addEventListener("timeupdate", () => {
      if (audio.currentTime >= to) { audio.pause(); audio.currentTime = from; }
      bar.style.width = Math.max(0, Math.min(100, (audio.currentTime - from) / len() * 100)) + "%";
    });
    audio.addEventListener("ended", () => { audio.currentTime = from; });
    const play = (restart = false) => {
      if (restart || audio.currentTime < from || audio.currentTime >= to) audio.currentTime = from;
      audio.play().catch(() => api.toast("Le son ne marche pas ici. Vérifie le volume."));
    };
    playBtn.onclick = () => (audio.paused ? play() : audio.pause());
    // Répéter: 5 seconds back (from the start if it was at the start).
    player.querySelector('[data-a="back"]').onclick = () => { audio.currentTime = Math.max(from, audio.currentTime - 5); play(); };
    slowBtn.onclick = () => {
      const slow = audio.playbackRate === 1;
      audio.playbackRate = slow ? 0.75 : 1; audio.preservesPitch = true;
      slowBtn.setAttribute("aria-pressed", String(slow));
    };

    /* ---- round 1: listen ---- */
    // Each word to catch with one look-alike (all of them would be too many to read).
    const words = shuffle(gaps.flatMap(g => [g.word, g.options[0]]));
    body.innerHTML = api.intro(act.intro);
    const r1 = el("div", "song-r1",
      `<p class="song-k">${esc(act.listenText || "Écoute la chanson. Quels mots tu entends ?")}</p>
       <div class="song-words">${words.map(w => `<span class="chip">${esc(w)}</span>`).join("")}</div>`);
    const go = el("button", "btn gold", "Je suis prêt(e) !"); go.type = "button";
    const row1 = el("div", "row center"); row1.append(go);
    body.append(player, r1, row1);

    /* ---- round 2: fill ---- */
    go.onclick = () => {
      r1.remove(); row1.remove();
      const box = el("div", "read-text song-text");
      const ok = new Set(), wrong = new Map(), nodes = [];
      lines.forEach(parts => {
        const p = el("p", parts.length ? "" : "song-gap-line");
        parts.forEach(x => {
          if (typeof x === "string") { p.append(document.createTextNode(x)); return; }
          p.append(nodes[x.gap] = gapEl(x.gap));
        });
        box.append(p);
      });
      const count = el("p", "counter"); count.id = "gc";
      const ck = api.checker(body, { onSolution: () => solveAll() });
      body.insertBefore(count, ck.fb); body.insertBefore(box, count);
      ck.info(act.fillText || (act.mode === "type" ? "Écris le mot que tu entends, ou touche un des mots proposés." : "Choisis le mot que tu entends."));
      upd();

      function upd() { count.textContent = `${ok.size} / ${gaps.length}`; if (ok.size === gaps.length) finish(); }
      function mark(i, node, right, shown = false) {
        if (ok.has(i)) return;
        if (right || shown) {
          ok.add(i); api.item(!shown && !wrong.get(i));
          const span = el("span", "song-ok", esc(found[i] || gaps[i].word));
          node.replaceWith(span);
          box.querySelector(`.gap-opts[data-g="${i}"]`)?.remove();
          if (!shown) ck.good("✓ Oui !");
          upd();
        } else {
          wrong.set(i, true); api.error(); flash(node, "bad"); ck.bad("✗ Écoute encore.");
        }
      }
      function gapEl(i) {
        const g = gaps[i], right = found[i] || g.word;
        if (act.mode !== "type") {
          const s = el("select", "song-sel");
          s.setAttribute("aria-label", `Mot ${i + 1}`);
          s.innerHTML = `<option value="">…</option>` + shuffle([right, ...g.options]).map(o => `<option>${esc(o)}</option>`).join("");
          s.onchange = () => { const v = s.value; if (!v) return; if (norm(v) === norm(right)) mark(i, s, true); else { s.value = ""; mark(i, s, false); } };
          return s;
        }
        const wrap = el("span", "song-in");
        const inp = el("input"); inp.type = "text"; inp.autocomplete = "off"; inp.spellcheck = false;
        inp.setAttribute("autocapitalize", "off"); inp.setAttribute("aria-label", `Mot ${i + 1}`);
        inp.size = Math.max(4, right.length);
        const opts = el("span", "gap-opts");
        opts.dataset.g = i; opts.hidden = true;
        shuffle([right, ...g.options]).forEach(o => {
          const b = el("button", "chip", esc(o)); b.type = "button";
          b.onmousedown = e => e.preventDefault();
          b.onclick = () => { inp.value = o; check(); };
          opts.append(b);
        });
        const check = () => { if (inp.value.trim()) mark(i, wrap, norm(inp.value) === norm(right)); };
        inp.onfocus = () => { box.querySelectorAll(".gap-opts").forEach(o => { o.hidden = o !== opts; }); };
        inp.onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); check(); } };
        inp.onchange = check;
        wrap.append(inp, opts);
        return wrap;
      }
      function solveAll() {
        gaps.forEach((_, i) => { if (nodes[i]) mark(i, nodes[i], true, true); });
      }
      let ended = false;
      function finish() {
        if (ended) return; ended = true;
        ck.lock(); ck.good(act.doneText || "✓ Bravo ! Écoute toute la strophe avec les mots.");
        box.classList.add("done");
        const again = el("button", "btn ghost", "▶ Écouter la strophe"); again.type = "button";
        again.onclick = () => play(true);
        const cont = el("button", "btn gold", "Continuer"); cont.type = "button";
        cont.onclick = () => { audio.pause(); done(); };
        ck.row.append(again, cont);
        const notes = gaps.filter(g => g.note);
        if (notes.length) {
          const nb = el("div", "song-notes", `<p class="song-k">${esc(act.notesTitle || "Les mots de la chanson")}</p>` +
            notes.map(g => `<div class="song-note"><strong>${esc(g.word)}</strong><span>${esc(g.note)}</span>${g.ua ? `<em>🇺🇦 ${esc(g.ua)}</em>` : ""}</div>`).join(""));
          ck.row.before(nb);
        }
        play(true);
        cont.focus({ preventScroll: true });
      }
    };
  });
}
