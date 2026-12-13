// Lecture: a short text to read, words in **bold** (e.g. the words of the day). Ungraded.
// With "words" [{ word, key?, def, example, ua }]: the bold words open a word card ("translate" = toggle label).
import { el, esc, richText } from "../lib/util.js";
import { wordText } from "../lib/wordcard.js";
import { say } from "../lib/speech.js";

export default function read(body, act, api) {
  return new Promise(done => {
    body.innerHTML = api.intro(act.intro) +
      `<article class="read-text">${act.heading ? `<h3>${esc(act.heading)}</h3>` : ""}${act.words ? "" : richText(act.text)}</article>`;
    if (act.words) body.querySelector(".read-text").replaceWith(wordText(act.text, { words: act.words, asset: api.asset, seen: new Set(), translate: act.translate || "Traduire" }));
    // Tap a bold word to hear it (when sound is on).
    if (!act.words) body.querySelector(".read-text").addEventListener("click", e => {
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
