// Texte à trous: a dialogue with gaps, filled one after another by choosing among options.
// Lines: [{ "who": "Le client", "text": "… {right|wrong|wrong} …", "hint": "shown after a wrong pick" }]. Optional "box": reference list.
// Optional "src" + "clip" ("0:07–0:20"): listen to just that passage of our video (Écouter / Plus lent).
import { el, esc, shuffle, flash } from "../lib/util.js";
import { clipBox } from "../lib/clip.js";
import { say } from "../lib/speech.js";

const GAP = /\{([^}]+)\}/g;

export default function gaps(body, act, api) {
  return new Promise(done => {
    const all = [];
    const lines = act.lines.map(l => {
      let html = "", last = 0;
      for (const m of l.text.matchAll(GAP)) {
        const opts = m[1].split("|").map(s => s.trim());
        html += esc(l.text.slice(last, m.index)) + `<span class="gap" data-g="${all.length}">…</span>`;
        all.push({ answer: opts[0], options: shuffle(opts), tries: 0, hint: l.hint });
        last = m.index + m[0].length;
      }
      return { ...l, html: html + esc(l.text.slice(last)) };
    });

    body.innerHTML = api.intro(act.intro) +
      (act.box ? `<details class="reread" open><summary>${esc(act.box.title || "Expressions utiles")}</summary><ul class="expr">${
        act.box.items.map(t => `<li>${esc(t)}</li>`).join("")}</ul></details>` : "") +
      (act.heading ? `<h3 class="dlg-h">${esc(act.heading)}</h3>` : "") +
      `<div class="counter" id="gc"></div><div class="dlg">${lines.map(l =>
        `<p class="ln">${l.who ? `<b>${esc(l.who)} :</b> ` : ""}${l.html}</p>`).join("")}</div>`;
    if (act.src && act.clip) body.querySelector(".intro")?.after(clipBox(api, act.src, act.clip, { slow: true }));
    const ck = api.checker(body, { hint: null, onSolution: () => pick(all[cur].answer, true) });
    const opts = el("div", "gap-opts");
    let cur = 0;

    const show = () => {
      body.querySelector("#gc").textContent = `${Math.min(cur + 1, all.length)} / ${all.length}`;
      if (cur >= all.length) {
        opts.remove(); ck.lock(); ck.good(act.doneText || "✓ Bravo, le dialogue est complet !");
        const go = el("button", "btn gold", "Continuer"); go.type = "button"; go.onclick = () => done();
        ck.row.append(go); go.focus(); return;
      }
      const g = all[cur], span = body.querySelector(`.gap[data-g="${cur}"]`);
      body.querySelectorAll(".gap.cur").forEach(x => x.classList.remove("cur"));
      span.classList.add("cur");
      opts.innerHTML = "";
      for (const o of g.options) {
        const b = el("button", "chip", esc(o)); b.type = "button";
        b.onclick = () => pick(o, false, b);
        opts.appendChild(b);
      }
      span.closest(".ln").after(opts);
      ck.reset();
      opts.querySelector("button").focus({ preventScroll: true });
      opts.scrollIntoView({ block: "nearest", behavior: "smooth" });
    };
    const pick = (o, solution, btn) => {
      const g = all[cur];
      if (o === g.answer) {
        const span = body.querySelector(`.gap[data-g="${cur}"]`);
        span.textContent = g.answer; span.classList.remove("cur"); span.classList.add(solution ? "shown" : "ok");
        api.item(!solution && g.tries === 0);
        say(span.closest(".ln").textContent.replace(/^[^:]*:\s*/, ""));
        cur++; show();
      } else {
        g.tries++; if (btn) { btn.disabled = true; flash(btn, "bad"); }
        ck.bad(g.hint ? "✗ " + g.hint : undefined);
      }
    };
    show();
  });
}
