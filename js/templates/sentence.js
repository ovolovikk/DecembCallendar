// T6 Construis la phrase: build each sentence from blocks (one right order, wrong blocks mixed in).
// JSON: { sentences: [{ blocks: [...in order], extra: [...wrong ones] }], box?: { title, items } }
import { el, esc } from "../lib/util.js";
import { buildSentence } from "../lib/builder.js";

export default function sentence(body, act, api) {
  return new Promise(async done => {
    body.innerHTML = api.intro(act.intro) +
      (act.box ? `<details class="reread" open><summary>${esc(act.box.title || "Les mots pour relier")}</summary><ul class="expr">${act.box.items.map(t => `<li>${esc(t)}</li>`).join("")}</ul></details>` : "");
    const count = el("p", "counter"); body.append(count);
    for (const [i, s] of act.sentences.entries()) {
      if (api.signal.aborted) return;
      count.textContent = `Phrase ${i + 1} / ${act.sentences.length}`;
      const box = el("div", "bld"); body.append(box);
      const ck = api.checker(body, { onSolution: () => box.showSolution() });
      const first = await buildSentence(box, s, ck);
      api.item(first); ck.lock();
      await new Promise(r => {
        const go = el("button", "btn gold", i === act.sentences.length - 1 ? "Continuer" : "Phrase suivante"); go.type = "button";
        ck.row.append(el("span", "spacer"), go); go.focus();
        go.onclick = () => { box.remove(); ck.fb.remove(); ck.row.remove(); r(); };
      });
    }
    done();
  });
}
