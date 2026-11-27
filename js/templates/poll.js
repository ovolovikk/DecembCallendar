// Open question without a right answer (e.g. "Quel temps fait-il chez toi ?").
import { el, esc } from "../lib/util.js";
import { say } from "../lib/speech.js";

export default function poll(body, act, api) {
  return new Promise(done => {
    body.innerHTML = api.intro(act.question, act.title || "Pour finir");
    const pick = el("div", "pick");
    act.options.forEach(o => {
      const b = el("button", "", esc(o)); b.type = "button"; b.setAttribute("aria-pressed", "false");
      b.onclick = () => {
        pick.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", "false"));
        b.setAttribute("aria-pressed", "true"); say(o.replace(/^\P{L}+/u, ""));
        go.disabled = false;
      };
      pick.appendChild(b);
    });
    const row = el("div", "row center");
    const go = el("button", "btn gold", "Continuer"); go.type = "button"; go.disabled = true;
    const skip = el("button", "link-btn", "Passer"); skip.type = "button";
    go.onclick = () => done(); skip.onclick = () => done();
    row.append(skip, go);
    body.append(pick, row);
  });
}
