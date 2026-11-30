export const $ = (s, root = document) => root.querySelector(s);
export const $$ = (s, root = document) => [...root.querySelectorAll(s)];
export const el = (tag, cls, html) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (html != null) n.innerHTML = html;
  return n;
};
export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const wait = ms => new Promise(r => setTimeout(r, ms));
export const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
export const starStr = (n, offCls = "off") => "★".repeat(n) + `<span class="${offCls}">${"★".repeat(3 - n)}</span>`;
export const pad2 = n => String(n).padStart(2, "0");

let toastT;
export function toast(msg) {
  const t = $("#toast");
  t.textContent = msg; t.classList.add("show");
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("show"), 2600);
}

/** Re-trigger a one-shot CSS animation class. */
export function flash(node, cls = "shake") {
  node.classList.remove(cls); void node.offsetWidth; node.classList.add(cls);
  setTimeout(() => node.classList.remove(cls), 450);
}

/** Plain text → HTML paragraphs; **word** becomes bold. Everything else is escaped. */
export const richText = s => String(s || "").split(/\n\s*\n/).map(p =>
  `<p>${esc(p.trim()).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/\n/g, "<br>")}</p>`).join("");
