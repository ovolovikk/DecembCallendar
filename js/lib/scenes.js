import { sapin } from "./sapin.js";

// Built-in SVG scenes. Snowman pieces are drawn with colour names so instructions can check them.
export const COLORS = {
  rouge: "#c8333f", bleu: "#2e6bd1", vert: "#2a8a52", noir: "#22252b", jaune: "#f0c02f",
  orange: "#ec7a1c", blanc: "#ffffff", violet: "#7d4bb3", rose: "#e86aa0", marron: "#7a4a24",
};
export const COLOR_LABEL = { rouge: "rouge", bleu: "bleu", vert: "vert", noir: "noir", jaune: "jaune", orange: "orange", blanc: "blanc", violet: "violet", rose: "rose", marron: "marron" };

// Pieces sharing a slot replace each other.
export const SLOTS = { bonnet: "tete", chapeau: "tete", manteau: "corps", pull: "corps" };
export const slotOf = p => SLOTS[p] || p;
// Default colour for uncoloured pieces / when none chosen.
const DEF = { nez: "orange", bras: "marron", sourire: "noir", boutons: "noir" };
export const COLORABLE = new Set(["bonnet", "chapeau", "echarpe", "gants", "manteau", "pull", "bottes", "nez", "boutons"]);

const c = (name, piece) => COLORS[name] || COLORS[DEF[piece]] || COLORS.rouge;

const PIECES = {
  bras: col => `<g stroke="${col}" stroke-width="5" stroke-linecap="round" fill="none">
      <path d="M60 125 L12 94 M28 104 L18 86"/><path d="M140 125 L188 94 M172 104 L182 86"/></g>`,
  manteau: col => `<path d="M58 104 Q100 96 142 104 L152 182 Q100 192 48 182 Z" fill="${col}"/>
      <path d="M100 100 L100 188" stroke="rgba(0,0,0,.25)" stroke-width="2"/>`,
  pull: col => `<path d="M60 104 Q100 96 140 104 L144 170 Q100 178 56 170 Z" fill="${col}"/>
      <path d="M58 160 Q100 168 142 160" stroke="rgba(255,255,255,.55)" stroke-width="4" fill="none"/>
      <path d="M62 116 Q100 108 138 116" stroke="rgba(255,255,255,.55)" stroke-width="4" fill="none"/>`,
  boutons: col => `<g fill="${col}"><circle cx="100" cy="124" r="5.5"/><circle cx="100" cy="146" r="5.5"/><circle cx="100" cy="168" r="5.5"/></g>`,
  bottes: col => `<g fill="${col}"><path d="M60 250 h26 v14 h10 q4 0 4 6 h-40 Z"/><path d="M114 250 h26 v20 h-40 q0-6 4-6 h10 Z"/></g>`,
  nez: col => `<path d="M100 70 L136 77 L100 83 Z" fill="${col}"/>`,
  sourire: col => `<path d="M84 86 Q100 100 116 86" stroke="${col}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`,
  cailloux: () => `<g fill="#6f7480">${[[84, 86], [90, 92], [97, 95], [104, 95], [111, 92], [117, 86]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.8"/>`).join("")}</g>`,
  echarpe: col => `<rect x="64" y="94" width="72" height="14" rx="7" fill="${col}"/>
      <rect x="110" y="100" width="14" height="40" rx="5" fill="${col}"/>
      <path d="M112 134 v8 M117 134 v8 M122 134 v8" stroke="${col}" stroke-width="2.5"/>`,
  bonnet: col => `<path d="M66 54 Q68 10 100 8 Q132 10 134 54 Z" fill="${col}"/>
      <rect x="62" y="46" width="76" height="13" rx="6" fill="#fff" opacity=".9"/>
      <circle cx="100" cy="8" r="9" fill="#fff"/>`,
  chapeau: col => `<rect x="72" y="2" width="56" height="44" rx="3" fill="${col}"/>
      <rect x="72" y="34" width="56" height="7" fill="rgba(255,255,255,.35)"/>
      <rect x="56" y="42" width="88" height="9" rx="4" fill="${col}"/>`,
  gants: col => `<g fill="${col}"><circle cx="12" cy="94" r="10"/><circle cx="188" cy="94" r="10"/>
      <circle cx="20" cy="86" r="4.5"/><circle cx="180" cy="86" r="4.5"/></g>`,
};
// Draw order (back to front).
const ORDER = ["bras", "manteau", "pull", "boutons", "bottes", "HEAD", "nez", "sourire", "cailloux", "echarpe", "bonnet", "chapeau", "gants"];

const BODY = `<ellipse cx="100" cy="272" rx="110" ry="10" fill="#fff" opacity=".8"/>
  <circle cx="100" cy="216" r="52" fill="#fbfdff" stroke="#c9d6ea" stroke-width="2"/>
  <circle cx="100" cy="138" r="42" fill="#fbfdff" stroke="#c9d6ea" stroke-width="2"/>`;
const HEAD = `<circle cx="100" cy="70" r="32" fill="#fbfdff" stroke="#c9d6ea" stroke-width="2"/>
  <circle cx="89" cy="63" r="3.5" fill="#22252b"/><circle cx="111" cy="63" r="3.5" fill="#22252b"/>`;

export const SNOWMAN_VIEWBOX = [-20, -6, 240, 286];

/** pieces: { bonnet: "rouge", nez: "orange", sourire: true, ... } */
export function snowman(pieces = {}, { bg = true, cls = "" } = {}) {
  const [x, y, w, h] = SNOWMAN_VIEWBOX;
  let out = "";
  for (const p of ORDER) {
    if (p === "HEAD") { out += HEAD; continue; }
    if (pieces[p]) {
      const name = typeof pieces[p] === "string" ? pieces[p] : "";
      out += `<g data-piece="${p}" data-color="${name}">${PIECES[p](c(name, p))}</g>`;
    }
  }
  const back = bg ? `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="16" fill="#8fb3e6"/>
    <rect x="${x}" y="230" width="${w}" height="${h - 236}" fill="#eef4fc"/>
    <g fill="#fff" opacity=".8"><circle cx="0" cy="20" r="2.5"/><circle cx="190" cy="40" r="2"/><circle cx="20" cy="160" r="2"/><circle cx="200" cy="190" r="2.5"/><circle cx="160" cy="10" r="1.8"/></g>` : "";
  return `<svg class="snowman ${cls}" viewBox="${x} ${y} ${w} ${h}" xmlns="http://www.w3.org/2000/svg">${back}<g class="sm">${BODY}${out}</g></svg>`;
}

// Cropped view boxes for small sticker icons.
const ICON_VB = {
  bonnet: "56 -4 88 66", chapeau: "50 -4 100 60", echarpe: "58 88 84 60", gants: "-2 76 36 30",
  manteau: "44 94 112 100", pull: "50 94 100 90", bottes: "54 244 92 30", nez: "94 62 46 28",
  boutons: "80 112 40 66", sourire: "78 76 44 30", cailloux: "78 76 44 30", bras: "4 80 60 50",
};
export function pieceIcon(piece, color) {
  const col = c(color, piece);
  return `<svg viewBox="${ICON_VB[piece]}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${PIECES[piece](col)}</svg>`;
}

export function renderScene(name, pieces) {
  if (name === "snowman") return snowman(pieces);
  if (name === "sapin") return sapin(pieces);
  return "";
}

/** Download an inline SVG as PNG. */
export async function downloadSvgPng(svgEl, filename) {
  const xml = new XMLSerializer().serializeToString(svgEl);
  const url = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(xml);
  const img = new Image();
  await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url; });
  const vb = svgEl.viewBox.baseVal;
  const scale = 1000 / vb.height;
  const cv = document.createElement("canvas");
  cv.width = Math.round(vb.width * scale); cv.height = 1000;
  cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
  const blob = await new Promise(r => cv.toBlob(r, "image/png"));
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
