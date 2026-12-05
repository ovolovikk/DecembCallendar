// Clickable words in a text: **bold** words become buttons that open a word card
// (sound fr-FR, "Réécouter", picture or example, definition, translation behind a toggle).
import { el, esc, richText } from "./util.js";
import { say } from "./speech.js";

export const norm = s => String(s || "").replace(/[’ʼ]/g, "'").replace(/\s+/g, " ").trim().toLowerCase();
/** The word entry for a bold piece of text: matched on "key" (the form in the text) or on "word". */
export const findWord = (words, txt) => words.find(w => norm(w.key || w.word) === norm(txt) || norm(w.word) === norm(txt));

/**
 * Text with clickable words.
 * opts: { words, asset, seen: Set of words already opened, translate: label of the translation toggle, onOpen(word) }
 */
export function wordText(text, opts) {
  const box = el("div", "read-text", richText(text));
  box.querySelectorAll("strong").forEach(s => {
    const w = findWord(opts.words, s.textContent);
    if (!w) return;
    const b = el("button", "wd" + (opts.seen.has(w.word) ? " seen" : ""), esc(s.textContent));
    b.type = "button"; b.dataset.w = w.word;
    b.setAttribute("aria-haspopup", "dialog");
    b.onclick = () => openCard(w, b, opts);
    s.replaceWith(b);
  });
  return box;
}

function openCard(w, from, opts) {
  opts.seen.add(w.word);
  from.closest(".read-text")?.querySelectorAll(`.wd`).forEach(b => { if (b.dataset.w === w.word) b.classList.add("seen"); });
  opts.onOpen?.(w);
  say(w.word, true);

  const back = el("div", "wcard-back");
  const card = el("div", "wcard");
  card.setAttribute("role", "dialog"); card.setAttribute("aria-modal", "true"); card.setAttribute("aria-label", w.word);
  card.innerHTML = `
    <button class="wcard-x" type="button" aria-label="Fermer">✕</button>
    ${w.image ? `<img class="wcard-img" src="${esc(opts.asset(w.image))}" alt="">` : ""}
    <p class="wcard-w">${esc(w.word)}</p>
    <button class="btn ghost wcard-say" type="button">🔊 Réécouter</button>
    ${w.def ? `<p class="wcard-def">${esc(w.def)}</p>` : ""}
    ${w.example ? `<p class="wcard-ex">« ${esc(w.example)} »</p>` : ""}
    ${w.ua ? `<button class="wcard-tr" type="button" aria-pressed="false" aria-expanded="false">${esc(opts.translate || "Traduire")}</button><p class="wcard-ua" hidden>🇺🇦 ${esc(w.ua)}</p>` : ""}`;
  back.appendChild(card);
  document.body.appendChild(back);

  const close = () => {
    back.remove(); document.removeEventListener("keydown", key, true);
    from.focus({ preventScroll: true });
  };
  const key = e => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); } };
  document.addEventListener("keydown", key, true);
  opts.signal?.addEventListener("abort", close, { once: true });
  back.addEventListener("click", e => { if (e.target === back) close(); });
  card.querySelector(".wcard-x").onclick = close;
  card.querySelector(".wcard-say").onclick = () => say(w.word, true);
  const tr = card.querySelector(".wcard-tr");
  if (tr) tr.onclick = () => {
    const ua = card.querySelector(".wcard-ua"); ua.hidden = !ua.hidden;
    tr.setAttribute("aria-pressed", String(!ua.hidden)); tr.setAttribute("aria-expanded", String(!ua.hidden));
  };
  // Keep Tab inside the card.
  card.addEventListener("keydown", e => {
    if (e.key !== "Tab") return;
    const f = [...card.querySelectorAll("button")];
    const i = f.indexOf(document.activeElement);
    if (e.shiftKey && i <= 0) { e.preventDefault(); f.at(-1).focus(); }
    else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
  });
  card.querySelector(".wcard-say").focus({ preventScroll: true });
}
