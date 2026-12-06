// Débat / écriture libre: a text box, no automatic check. The day's words used light up. Sent to the teacher.
// JSON: { question, words?: [...] (default: the day's vocab), minSentences?, optional?: true }
import { el, esc } from "../lib/util.js";

const norm = s => String(s || "").toLowerCase().normalize("NFC").replace(/[’]/g, "'");
export default function write(body, act, api) {
  return new Promise(done => {
    const words = act.words || api.day?.vocab || [];
    body.innerHTML = api.intro(act.intro) + `<p class="wr-q">${esc(act.question)}</p>`;
    const ta = el("textarea", "wr-ta"); ta.rows = 7; ta.setAttribute("aria-label", act.question);
    ta.placeholder = act.placeholder || "Écris 4–5 phrases…";
    const chips = el("div", "wr-words", words.map(w => `<span class="chip" data-w="${esc(w)}">${esc(w)}</span>`).join(""));
    const count = el("p", "counter");
    const row = el("div", "row center");
    const skip = el("button", "btn ghost", "Passer"); skip.type = "button"; skip.hidden = !act.optional;
    const go = el("button", "btn gold", "J'ai fini"); go.type = "button";
    row.append(skip, go);
    body.append(ta, el("p", "small", "Les mots du jour que tu utilises s'allument :"), chips, count, row);
    const upd = () => {
      const t = norm(ta.value);
      let n = 0;
      chips.querySelectorAll(".chip").forEach(c => { const on = new RegExp(`(^|[^\\p{L}])${norm(c.dataset.w).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "u").test(t); c.classList.toggle("on", on); n += on; });
      const s = (ta.value.match(/[^.!?]+[.!?]+/g) || []).length;
      count.textContent = `${s} phrase${s > 1 ? "s" : ""} · ${n} mot${n > 1 ? "s" : ""} du jour`;
      go.disabled = !ta.value.trim() && !api.teacher;
    };
    ta.addEventListener("input", upd); upd();
    go.onclick = () => { api.answer(act.question, ta.value); done(); };
    skip.onclick = () => done();
  });
}
