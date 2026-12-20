// T5 Quiz: one correct option, hint removes a wrong option, solution after 2 mistakes.
// "mix": questions in random order. A "{gap}" in the text is filled when solved. "rule": { title, lines: { "<answer>": "…" } } =
// a reminder that stays visible; the line of the right answer lights up after a mistake.
// Optional per question: "accept" = other options also right (with "acceptNote" shown when one of them is picked).
import { el, esc, shuffle } from "../lib/util.js";
import { say } from "../lib/speech.js";

const secs = t => { const [m, s] = String(t).trim().split(":").map(Number); return (m || 0) * 60 + (s || 0); };

export default function quiz(body, act, api) {
  return new Promise(done => {
    const qs = act.mix ? shuffle(act.questions) : act.questions;
    let qi = 0, ruleOpen = true;
    const ask = async () => {
      if (qi >= qs.length) { done(); return; }
      const q = qs[qi];
      let solved = false;
      body.innerHTML = api.intro(q.intro || act.intro, `${act.title || api.step} · ${qi + 1} / ${qs.length}`);
      if (q.image) body.appendChild(el("div", "q-emoji", esc(q.image))).setAttribute("aria-hidden", "true");
      if (q.board) body.appendChild(el("div", "q-board", esc(q.board)));
      if (q.scene) {
        const { renderScene } = await import("../lib/scenes.js");
        const w = el("div", "q-scene", renderScene(q.scene.name, q.scene.pieces || {}));
        w.setAttribute("role", "img"); w.setAttribute("aria-label", "Image de la question");
        body.appendChild(w);
      }
      if (act.rule) {
        const r = el("details", "reread rule", `<summary>${esc(act.rule.title || "Rappel")}</summary><ul>${Object.entries(act.rule.lines).map(([k, t]) => `<li data-r="${esc(k)}">${esc(t)}</li>`).join("")}</ul>`);
        r.open = ruleOpen; r.ontoggle = () => { if (r.isConnected) ruleOpen = r.open; };
        body.appendChild(r);
      }
      // « de l' » + eau: no space after the apostrophe.
      const full = a => q.text.replace(/\{gap\}( ?)/, (_, sp) => a + (a.endsWith("'") ? "" : sp));
      if (q.text) body.appendChild(el("p", "q-text", esc(q.text).replace("{gap}", `<span class="gap cur">…</span>`)));
      const opts = el("div", "opts"); body.appendChild(opts);
      const options = act.shuffle === false || q.shuffle === false ? q.options : shuffle(q.options);
      const btns = options.map(o => {
        const b = el("button", "opt", `<span>${esc(o)}</span><span aria-hidden="true"></span>`);
        b.type = "button"; b.dataset.o = o; b.onclick = () => choose(b, o); opts.appendChild(b); return b;
      });
      const nx = el("button", "btn gold", qi === qs.length - 1 ? "Continuer" : "Question suivante");
      nx.type = "button"; nx.hidden = true;
      const ck = api.checker(body, {
        hint: q.hint,
        onHint: q.options.length > 2 ? () => {
          const cand = btns.filter(b => !b.disabled && b.dataset.o !== q.answer);
          if (cand.length > 1) { cand[0].disabled = true; cand[0].classList.add("gone"); }
        } : undefined,
        onSolution: () => finish(true),
      });
      ck.row.append(el("span", "spacer"), nx);
      const finish = (asSolution, picked = q.answer) => {
        solved = true;
        const gap = /\{gap\}/.test(q.text || "");
        if (gap) body.querySelector(".q-text").innerHTML = esc(full("\u0001" + picked)).replace("\u0001" + esc(picked), `<span class="gap ok">${esc(picked)}</span>`);
        btns.forEach(b => { b.disabled = true; if (b.dataset.o === picked) { b.classList.add("good"); b.lastChild.textContent = "✓"; } });
        const note = picked !== q.answer && q.acceptNote ? q.acceptNote : q.explanation || "";
        ck.good((asSolution ? `Solution : ${q.answer}. ` : "✓ Oui ! ") + note);
        ck.lock();
        api.item(!asSolution && ck.wrong === 0, q.cat);
        if (q.time && (act.youtube || act.src)) replay(q.time);
        nx.hidden = false; nx.focus();
        say(gap ? full(picked) : picked);
      };
      const choose = (b, o) => {
        if (solved) return;
        if (o === q.answer || (q.accept || []).includes(o)) { finish(false, o); return; }
        b.classList.add("bad"); b.disabled = true; b.lastChild.textContent = "✗";
        body.querySelectorAll(".rule li").forEach(li => li.classList.toggle("hl", li.dataset.r === q.answer));
        if (act.rule) body.querySelector(".rule").open = true;
        ck.bad(q.wrongHint || act.wrongHint ? "✗ " + (q.wrongHint || act.wrongHint) : undefined);
      };
      // Timecode next to the explanation + a button that plays just that part of the video.
      const replay = time => {
        const [a, b] = String(time).split(/[–-]/).map(secs);
        const box = el("div", "replay");
        box.innerHTML = `<span class="tc">⏱ ${esc(time)}</span>`;
        const rb = el("button", "btn ghost", "▶ Réécouter ce passage"); rb.type = "button";
        rb.onclick = () => {
          box.querySelector(".video")?.remove();
          const v = el("div", "video");
          if (act.src) {
            // Our own file: jump to the passage and stop a second after it.
            const vid = el("video");
            Object.assign(vid, { src: api.asset(act.src), controls: true, playsInline: true, preload: "auto", title: "Extrait de la vidéo" });
            const from = Math.max(0, a - 1), to = b ? b + 1 : Infinity;
            vid.addEventListener("loadedmetadata", () => { vid.currentTime = from; vid.play().catch(() => {}); }, { once: true });
            vid.addEventListener("timeupdate", () => { if (vid.currentTime >= to) { vid.pause(); vid.currentTime = from; } });
            v.appendChild(vid); box.appendChild(v);
            return;
          }
          const end = b ? `&end=${b + 1}` : "";
          v.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(act.youtube)}?start=${Math.max(0, a - 1)}${end}&autoplay=1&rel=0&hl=fr"
            title="Extrait de la vidéo" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
          box.appendChild(v);
        };
        box.insertBefore(rb, box.firstChild.nextSibling);
        ck.fb.after(box);
      };
      nx.onclick = () => { qi++; ask(); };
    };
    ask();
  });
}
