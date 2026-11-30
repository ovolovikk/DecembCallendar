// Lecture: a short text to read, words in **bold** (e.g. the words of the day). Ungraded.
import { el, esc, richText } from "../lib/util.js";
import { say } from "../lib/speech.js";

export default function read(body, act, api) {
  return new Promise(done => {
    body.innerHTML = api.intro(act.intro) +
      `<article class="read-text">${act.heading ? `<h3>${esc(act.heading)}</h3>` : ""}${richText(act.text)}</article>`;
    // Tap a bold word to hear it (when sound is on).
    body.querySelector(".read-text").addEventListener("click", e => {
      const b = e.target.closest("strong");
      if (b) say(b.textContent);
    });
    const row = el("div", "row");
    const go = el("button", "btn gold", act.button || "J'ai lu le texte"); go.type = "button";
    go.onclick = () => done();
    row.append(go);
    body.appendChild(row);
  });
}
