// Ton avis: a list (emoji + words, or situations); for each one pick a choice, and optionally 1–2 reasons.
// No right answer. Tap the words to hear them. A2: "phrase" per choice ({g} = the item), Mon top 3 / Mon flop 3.
// JSON: { items: [{ id, text, emoji? }], choices: [{ id, label, phrase? }], reasons?: [...], maxReasons?: 2, top?: id, flop?: id }
import { el, esc, shuffle, toast } from "../lib/util.js";
import { say } from "../lib/speech.js";

export default function opinions(body, act, api) {
  return new Promise(done => {
    const items = act.shuffle === false ? act.items : shuffle(act.items);
    const pick = {}, why = {};
    (api.shared.opinions ||= pick);
    body.innerHTML = api.intro(act.intro);
    const list = el("div", "op-list"); body.append(list);
    for (const it of items) {
      const row = el("div", "op-row");
      row.dataset.id = it.id;
      row.innerHTML = `<button class="op-word" type="button">${it.emoji ? `<span class="e" aria-hidden="true">${esc(it.emoji)}</span>` : ""}<span>${esc(it.text)}</span></button>
        <div class="op-ch" role="group" aria-label="${esc(it.text)}">${act.choices.map(c => `<button type="button" class="op-c c-${esc(c.id)}" data-c="${esc(c.id)}" aria-pressed="false">${esc(c.label)}</button>`).join("")}</div>
        ${act.reasons ? `<div class="op-why" hidden><span class="small">Pourquoi ? (${act.maxReasons || 2} max)</span>${shuffle(act.reasons).map(r => `<button type="button" class="chip op-r" aria-pressed="false">${esc(r)}</button>`).join("")}</div>` : ""}
        <p class="op-phrase" hidden></p>`;
      row.querySelector(".op-word").onclick = () => say(it.text, true);
      row.querySelectorAll(".op-c").forEach(b => b.onclick = () => {
        pick[it.id] = b.dataset.c;
        row.querySelectorAll(".op-c").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
        const c = act.choices.find(c => c.id === b.dataset.c);
        const ph = row.querySelector(".op-phrase");
        if (c.phrase) {
          const t = c.phrase.replace("{g}", it.text);
          ph.innerHTML = `<span>${esc(t)}</span> <button type="button" class="link-btn op-copy">Copier</button>`;
          ph.querySelector(".op-copy").onclick = () => navigator.clipboard?.writeText(t).then(() => toast("Copié !"), () => toast(t));
          ph.hidden = false;
        }
        const w = row.querySelector(".op-why"); if (w) w.hidden = false;
        sync();
      });
      row.querySelectorAll(".op-r").forEach(b => b.onclick = () => {
        const set = (why[it.id] ||= []), r = b.textContent, max = act.maxReasons || 2;
        if (set.includes(r)) set.splice(set.indexOf(r), 1);
        else { if (set.length >= max) return toast(`${max} raisons maximum.`); set.push(r); }
        row.querySelectorAll(".op-r").forEach(x => x.setAttribute("aria-pressed", String(set.includes(x.textContent))));
      });
      list.append(row);
    }
    const sum = el("div", "op-sum"); sum.hidden = !(act.top || act.flop); body.append(sum);
    const count = el("p", "counter");
    const row = el("div", "row center");
    const go = el("button", "btn gold", act.button || "Continuer"); go.type = "button";
    row.append(go); body.append(count, row);
    const name = id => act.items.find(i => i.id === id)?.text;
    function sync() {
      const n = Object.keys(pick).length;
      count.textContent = `${n} / ${items.length}`;
      go.disabled = !api.teacher && n < items.length;
      const by = c => act.items.filter(i => pick[i.id] === c).slice(0, 3).map(i => `<li>${esc(name(i.id))}</li>`).join("") || `<li class="small">…</li>`;
      sum.innerHTML = (act.top ? `<div><h4>Mon top 3 💚</h4><ol>${by(act.top)}</ol></div>` : "") + (act.flop ? `<div><h4>Mon flop 3 🙈</h4><ol>${by(act.flop)}</ol></div>` : "");
    }
    go.onclick = () => {
      // Sent to the teacher with the day's result.
      api.answer(act.title || "Mon avis", items.filter(i => pick[i.id]).map(i => `${i.text} : ${act.choices.find(c => c.id === pick[i.id]).label}${why[i.id]?.length ? ` (${why[i.id].join(", ")})` : ""}`).join("\n"));
      done();
    };
    sync();
  });
}
