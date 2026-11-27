// T17 Surligner: tap every word of the category. Targets are marked [like this] in the JSON text.
import { el, esc, flash } from "../lib/util.js";
import { say } from "../lib/speech.js";

export function parseTargets(text) {
  const out = []; const re = /\[([^\]]+)\]|([\p{L}\p{M}’'-]+)|([^[\p{L}]+)/gu;
  let m, t = 0;
  while ((m = re.exec(text))) {
    if (m[1] != null) out.push({ kind: "target", text: m[1], t: t++ });
    else if (m[2] != null) out.push({ kind: "word", text: m[2] });
    else out.push({ kind: "sep", text: m[3] });
  }
  return out;
}

export default function highlight(body, act, api) {
  return new Promise(done => {
    const toks = parseTargets(act.text);
    const total = toks.filter(x => x.kind === "target").length;
    const found = new Set();
    body.innerHTML = api.intro(act.intro);
    const cnt = el("p", "counter", `0 / ${total} trouvés`); cnt.style.margin = "0";
    const p = el("p", "htext", toks.map(x => x.kind === "sep" ? esc(x.text)
      : `<span class="w" role="button" tabindex="0"${x.kind === "target" ? ` data-t="${x.t}"` : ""}>${esc(x.text)}</span>`).join(""));
    body.append(cnt, p);
    const ck = api.checker(body, { hint: act.hint, onSolution: () => solve() });
    let wrongSinceHit = 0;
    const finish = asSolution => {
      ck.lock(); ck.good(asSolution ? "Voilà tous les mots." : `✓ Bravo, tu as trouvé les ${total} mots !`);
      const go = el("button", "btn gold", "Continuer"); go.type = "button"; go.onclick = () => done();
      ck.row.append(el("span", "spacer"), go); go.focus();
    };
    const hit = t => {
      found.add(t);
      p.querySelectorAll(`[data-t="${t}"]`).forEach(s => s.classList.add("hit"));
      cnt.textContent = `${found.size} / ${total} trouvés`;
    };
    const solve = () => {
      for (const x of toks) if (x.kind === "target" && !found.has(x.t)) { hit(x.t); api.item(false); }
      finish(true);
    };
    const tap = s => {
      if (found.size === total) return;
      if (s.dataset.t != null) {
        const t = +s.dataset.t;
        if (found.has(t)) return;
        hit(t); say(s.textContent); api.item(wrongSinceHit === 0); wrongSinceHit = 0;
        ck.good("✓ Oui !");
        if (found.size === total) finish(false);
      } else if (!s.classList.contains("hit")) {
        flash(s, "miss"); wrongSinceHit++; ck.bad("✗ Ce mot n'est pas dans la catégorie.");
      }
    };
    p.addEventListener("click", e => { const s = e.target.closest(".w"); if (s) tap(s); });
    p.addEventListener("keydown", e => {
      const s = e.target.closest(".w");
      if (s && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); tap(s); }
    });
  });
}
