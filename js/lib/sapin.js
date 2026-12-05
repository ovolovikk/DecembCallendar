// The Christmas tree scene (day 5): a fir with hooks on its branches and 13 kinds of decorations.
// A tree is described by a plain object, so instructions can be checked and scenes written in JSON:
//   { top: "etoile", foot: "tapis", around: ["guirlande", "lumieres"], hooks: { m1: "ange", b3: "boule:rouge" } }

export const VB = [0, 0, 300, 380];

// Hooks on the branches: row (haut / milieu / bas) and side (gauche / centre / droite).
export const HOOKS = [
  { id: "h1", x: 124, y: 118, row: "haut", side: "gauche" },
  { id: "h2", x: 150, y: 96, row: "haut", side: "centre" },
  { id: "h3", x: 176, y: 118, row: "haut", side: "droite" },
  { id: "m1", x: 94, y: 196, row: "milieu", side: "gauche" },
  { id: "m2", x: 150, y: 192, row: "milieu", side: "centre" },
  { id: "m3", x: 206, y: 196, row: "milieu", side: "droite" },
  { id: "b1", x: 66, y: 280, row: "bas", side: "gauche" },
  { id: "b2", x: 108, y: 284, row: "bas", side: "gauche" },
  { id: "b3", x: 150, y: 286, row: "bas", side: "centre" },
  { id: "b4", x: 192, y: 284, row: "bas", side: "droite" },
  { id: "b5", x: 234, y: 280, row: "bas", side: "droite" },
];
export const hookById = id => HOOKS.find(h => h.id === id);

// Where each kind of decoration may go.
export const PLACE = { etoile: "top", tapis: "foot", guirlande: "around", lumieres: "around" };
export const placeOf = k => PLACE[k] || "hook";
export const KINDS = ["etoile", "boule", "guirlande", "lumieres", "noeud", "pomme", "clochette", "sucre", "biscuit", "ange", "flocon", "faitmain", "tapis"];

export const BALL = { rouge: "#d23545", bleu: "#2f6fd6", or: "#e8b538", argent: "#c9d3e0", vert: "#2f9a5c", violet: "#8a55c4", rose: "#e874a8" };

// Centre of a decoration on the picture (for the "?" points), in viewBox units.
export function spotOf(kind, hookId) {
  if (kind === "etoile") return { x: 150, y: 34 };
  if (kind === "tapis") return { x: 150, y: 356 };
  if (kind === "guirlande") return { x: 196, y: 162 };
  if (kind === "lumieres") return { x: 108, y: 258 };
  const h = hookById(hookId);
  return { x: h.x, y: h.y + 13 };
}

/* ---------- drawing ---------- */
const GOLD = "#f1c24b", GOLD_D = "#c98f1c";

// Each hanging decoration is drawn around (0,0) = the hook; it hangs below it.
const ORN = {
  boule: (c = "rouge") => {
    const col = BALL[c] || BALL.rouge;
    return `<path d="M0-2v5" stroke="${GOLD_D}" stroke-width="1.2"/><rect x="-3.2" y="2" width="6.4" height="4" rx="1" fill="${GOLD}"/>
      <circle cy="15" r="10" fill="${col}"/><circle cy="15" r="10" fill="url(#sp-shine)"/>
      <path d="M-9 13q9 4 18 0" stroke="#fff" stroke-opacity=".35" stroke-width="1.4" fill="none"/>`;
  },
  noeud: () => `<g fill="#d23545" stroke="#8f1830" stroke-width="1" stroke-linejoin="round">
      <path d="M0 8c-6-8-15-7-13 0s7 6 13 0Z"/><path d="M0 8c6-8 15-7 13 0s-7 6-13 0Z"/>
      <path d="M-2 10l-6 14 4-1 2 4 3-16Z"/><path d="M2 10l6 14-4-1-2 4-3-16Z"/></g>
      <circle cy="8.5" r="3.2" fill="#ef5b69" stroke="#8f1830" stroke-width="1"/>`,
  pomme: () => `<path d="M0-2v4" stroke="#6b4423" stroke-width="1.4"/>
      <path d="M0 2c8 2 10 12 7 18-2 5-5 7-7 7s-5-2-7-7c-3-6-1-16 7-18Z" fill="#8a5a2b"/>
      <g fill="none" stroke="#5a3616" stroke-width="1.2" stroke-linecap="round">
      <path d="M-6 9q6 3 12 0M-7 14q7 3 14 0M-6 19q6 3 12 0M-4 24q4 2 8 0"/><path d="M-3 6v18M3 6v18"/></g>
      <path d="M-4 6q-2 4 0 6" stroke="#c99a5e" stroke-width="1.2" fill="none"/>`,
  clochette: () => `<path d="M0-2v4" stroke="${GOLD_D}" stroke-width="1.2"/>
      <path d="M0 2c-6 0-8 6-8 11 0 5-3 7-4 9h24c-1-2-4-4-4-9 0-5-2-11-8-11Z" fill="${GOLD}" stroke="${GOLD_D}" stroke-width="1.2"/>
      <circle cy="24.5" r="3" fill="${GOLD_D}"/><path d="M-4 8q-1 5 0 9" stroke="#fff6d0" stroke-width="1.6" fill="none" stroke-linecap="round"/>
      <path d="M0 2.5c-4-4.5-8.5-3.5-7.5 0s4.5 2 7.5 0Zm0 0c4-4.5 8.5-3.5 7.5 0s-4.5 2-7.5 0Z" fill="#d23545" stroke="#8f1830" stroke-width=".8"/>`,
  sucre: () => `<path d="M2 28V8a6 6 0 0 0-12 0" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/>
      <path d="M2 28V8a6 6 0 0 0-12 0" fill="none" stroke="#d23545" stroke-width="5" stroke-linecap="butt" stroke-dasharray="3.2 3.2"/>
      <path d="M2 28V8a6 6 0 0 0-12 0" fill="none" stroke="#8f1830" stroke-opacity=".25" stroke-width="5.6" stroke-linecap="round" style="mix-blend-mode:multiply"/>`,
  biscuit: () => `<path d="M0-2v4" stroke="#6b4423" stroke-width="1.2"/>
      <g fill="#b9743a" stroke="#8a4f22" stroke-width="1" stroke-linejoin="round">
      <path d="M-4 9h8l9 3c3 1 2 5-1 4l-6-1 1 6 5 7c2 2-1 5-3 3l-5-6h-2l-5 6c-2 2-5-1-3-3l5-7 1-6-6 1c-3 1-4-3-1-4Z"/>
      <circle cy="6" r="5.6"/></g>
      <g fill="none" stroke="#fff" stroke-width="1.1" stroke-linecap="round">
      <path d="M-8.5 12.5l1.5 1.5-1.5 1.5M8.5 12.5l-1.5 1.5 1.5 1.5M-5 25l1.5-1.5M5 25l-1.5-1.5"/><path d="M-2 8q2 1.6 4 0"/></g>
      <g fill="#fff"><circle cx="-2" cy="5" r=".9"/><circle cx="2" cy="5" r=".9"/></g>
      <g fill="#d23545"><circle cy="14" r="1.2"/><circle cy="18" r="1.2"/></g>`,
  ange: () => `<path d="M0-2v4" stroke="${GOLD_D}" stroke-width="1.2"/>
      <g fill="#f4f7ff" stroke="#b9c6dc" stroke-width="1">
      <path d="M-3 12c-10-8-15-2-12 6 3 4 8 3 12-1Z"/><path d="M3 12c10-8 15-2 12 6-3 4-8 3-12-1Z"/></g>
      <path d="M-2 11h4l7 18h-18Z" fill="#fff" stroke="#b9c6dc" stroke-width="1"/>
      <path d="M-8 26h16" stroke="${GOLD}" stroke-width="1.6"/>
      <circle cy="7" r="4.6" fill="#f6d2b4"/><path d="M-4.6 6c0-4 9.2-4 9.2 0-1-2-8-2-9.2 0Z" fill="#e8b538"/>
      <ellipse cy="1" rx="5.5" ry="1.6" fill="none" stroke="${GOLD}" stroke-width="1.4"/>`,
  flocon: () => `<path d="M0-2v4" stroke="#b9c6dc" stroke-width="1.2"/>
      <g transform="translate(0 14)" stroke-linecap="round" fill="none">
      ${["#7f9cc9|3.6", "#fff|2"].map(v => { const [c, w] = v.split("|"); return `<g stroke="${c}" stroke-width="${w}">` +
        [0, 60, 120].map(a => `<path transform="rotate(${a})" d="M0-11v22M-3.5-8l3.5 3 3.5-3M-3.5 8l3.5-3 3.5 3"/>`).join("") + "</g>"; }).join("")}
      <circle r="2" fill="#dfe9fb"/></g>`,
  faitmain: () => `<path d="M0-2v5" stroke="#8a4f22" stroke-width="1.2"/>
      <path d="M0 27C-14 17-13 5-6.5 5 -3 5 0 8 0 10 0 8 3 5 6.5 5 13 5 14 17 0 27Z" fill="#c9304a" stroke="#8f1830" stroke-width="1"/>
      <path d="M0 23.5C-10 16-9.5 8.2-6 8.2-3.4 8.2-1 10.6 0 13 1 10.6 3.4 8.2 6 8.2 9.5 8.2 10 16 0 23.5Z" fill="none" stroke="#fff" stroke-width="1" stroke-dasharray="2 1.6"/>
      <circle cx="-4" cy="13" r="1.6" fill="#f1c24b"/><circle cx="4" cy="15" r="1.3" fill="#fff"/>`,
};

function tier(ay, by, w, n) {
  const step = (2 * w) / n;
  let d = `M150 ${ay} L${150 - w} ${by}`;
  for (let i = 0; i < n; i++) {
    const x0 = 150 - w + i * step;
    d += ` Q${x0 + step / 2} ${by + 11} ${x0 + step} ${by}`;
  }
  return d + " Z";
}

const DEFS = `<defs>
  <radialGradient id="sp-shine" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".28"/></radialGradient>
  <radialGradient id="sp-glow"><stop offset="0" stop-color="#ffe9a3" stop-opacity=".9"/><stop offset="1" stop-color="#ffe9a3" stop-opacity="0"/></radialGradient>
  <linearGradient id="sp-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#22345f"/><stop offset="1" stop-color="#3a5288"/></linearGradient>
  <linearGradient id="sp-fir" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2f8a5a"/><stop offset=".55" stop-color="#1f6b45"/><stop offset="1" stop-color="#155236"/></linearGradient>
</defs>`;

const BACK = `<rect width="300" height="380" rx="16" fill="url(#sp-wall)"/>
  <g fill="#fff" opacity=".55"><circle cx="26" cy="40" r="1.6"/><circle cx="270" cy="70" r="1.3"/><circle cx="40" cy="150" r="1.2"/><circle cx="262" cy="190" r="1.6"/><circle cx="230" cy="24" r="1.1"/><circle cx="70" cy="90" r="1"/></g>
  <path d="M0 330h300v34a16 16 0 0 1-16 16H16A16 16 0 0 1 0 364Z" fill="#c99868"/>
  <path d="M0 330h300" stroke="#a8784c" stroke-width="2"/>
  <g stroke="#b78757" stroke-width="1"><path d="M0 346h300M0 362h300"/></g>`;

const TREE = `<rect x="138" y="318" width="24" height="26" rx="3" fill="#7a4a24"/><rect x="138" y="318" width="9" height="26" fill="#94602f"/>
  <path d="${tier(150, 320, 136, 9)}" fill="url(#sp-fir)"/>
  <path d="${tier(100, 236, 106, 7)}" fill="url(#sp-fir)"/>
  <path d="${tier(40, 150, 72, 5)}" fill="url(#sp-fir)"/>
  <g fill="none" stroke="#14492f" stroke-width="1.6" stroke-linecap="round" opacity=".55">
    <path d="M150 64v70M150 130v90M150 216v94"/>
    <path d="M128 118l-12 22M172 118l12 22M110 200l-18 28M190 200l18 28M96 282l-22 30M204 282l22 30"/></g>
  <g fill="#e9f2ff" opacity=".9">
    <path d="M78 150q8 7 16 0q8 7 16 0" /><path d="M190 150q8 7 16 0q8 7 16 0"/>
    <path d="M44 236q9 7 18 0q9 7 18 0"/><path d="M220 236q9 7 18 0q9 7 18 0"/></g>`;

const STAR = `<circle cx="150" cy="34" r="26" fill="url(#sp-glow)"/>
  <path d="M150 12l6.5 14 15.5 1.7-11.6 10.4 3.3 15.2L150 45.6l-13.7 7.7 3.3-15.2L128 27.7l15.5-1.7Z" fill="${GOLD}" stroke="${GOLD_D}" stroke-width="1.6" stroke-linejoin="round"/>
  <path d="M150 20l3.5 8 8 1" fill="none" stroke="#fff6d0" stroke-width="1.6" stroke-linecap="round"/>`;

const TAPIS = `<ellipse cx="150" cy="352" rx="126" ry="17" fill="#b32f3a"/>
  <ellipse cx="150" cy="350" rx="126" ry="17" fill="#c9304a"/>
  <ellipse cx="150" cy="350" rx="112" ry="12" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="1 7" stroke-linecap="round"/>
  <ellipse cx="150" cy="350" rx="126" ry="17" fill="none" stroke="#f4ead8" stroke-width="3"/>`;

const garland = paths => paths.map(d =>
  `<path d="${d}" fill="none" stroke="${GOLD_D}" stroke-width="6" stroke-linecap="round"/>` +
  `<path d="${d}" fill="none" stroke="${GOLD}" stroke-width="5" stroke-linecap="round" stroke-dasharray="1.5 2.5"/>` +
  `<path d="${d}" fill="none" stroke="#fff3c4" stroke-width="2" stroke-linecap="round" stroke-dasharray="1 6"/>`).join("");
// Strands sit between the rows of hooks, so they never hide a decoration.
const GUIRLANDE = garland(["M96 156Q150 186 206 152", "M44 318Q150 344 258 316"]);

const LIGHT_COLS = ["#ff5a5f", "#ffd23f", "#3ec1ff", "#7be07b", "#ff8bd1"];
// strands: [[x0, y0, cx, cy, x1, y1], bulbs]
function lights(strands) {
  let s = "", k = 0;
  for (const [[x0, y0, cx, cy, x1, y1], n] of strands) {
    s += `<path d="M${x0} ${y0}Q${cx} ${cy} ${x1} ${y1}" fill="none" stroke="#173a26" stroke-width="1.2"/>`;
    for (let i = 1; i < n; i++) {
      const t = i / n, u = 1 - t;
      const x = (u * u * x0 + 2 * u * t * cx + t * t * x1).toFixed(1), y = (u * u * y0 + 2 * u * t * cy + t * t * y1 + 3).toFixed(1);
      const c = LIGHT_COLS[k++ % LIGHT_COLS.length];
      s += `<circle cx="${x}" cy="${y}" r="6.5" fill="${c}" opacity=".28" class="sp-glow"/><ellipse cx="${x}" cy="${y}" rx="2.6" ry="3.4" fill="${c}"/>`;
    }
  }
  return s;
}
const LUMIERES = lights([[[126, 78, 150, 90, 174, 76], 4], [[80, 244, 150, 280, 220, 242], 10]]);

/** SVG for a tree. */
export function sapin(t = {}, { cls = "" } = {}) {
  const around = new Set(t.around || []);
  let hooks = "";
  for (const h of HOOKS) {
    const v = t.hooks?.[h.id];
    if (!v) continue;
    const [k, c] = String(v).split(":");
    if (!ORN[k]) continue;
    hooks += `<g data-kind="${k}" data-hook="${h.id}"${c ? ` data-color="${c}"` : ""} transform="translate(${h.x} ${h.y})">${ORN[k](c)}</g>`;
  }
  return `<svg class="sapin ${cls}" viewBox="${VB.join(" ")}" xmlns="http://www.w3.org/2000/svg">${DEFS}${BACK}` +
    (t.foot === "tapis" ? `<g data-kind="tapis">${TAPIS}</g>` : "") +
    `<g class="sp-tree">${TREE}` +
    (around.has("guirlande") ? `<g data-kind="guirlande">${GUIRLANDE}</g>` : "") +
    (around.has("lumieres") ? `<g data-kind="lumieres" class="sp-lights">${LUMIERES}</g>` : "") +
    hooks +
    (t.top === "etoile" ? `<g data-kind="etoile">${STAR}</g>` : "") +
    `</g></svg>`;
}

/** Small icon of one decoration for the tray / memory cards. */
export function ornIcon(kind, color) {
  const [vb, art] = kind === "etoile" ? ["124 8 52 50", STAR]
    : kind === "tapis" ? ["-36 -20 72 40", `<ellipse cy="3" rx="33" ry="15" fill="#b32f3a"/><ellipse rx="33" ry="15" fill="#c9304a" stroke="#f4ead8" stroke-width="2.5"/>
        <ellipse rx="26" ry="10.5" fill="none" stroke="#fff" stroke-width="1.6" stroke-dasharray="1 5" stroke-linecap="round"/><ellipse cy="-2" rx="9" ry="4" fill="#7a4a24"/>`]
    : kind === "guirlande" ? ["8 4 84 34", garland(["M12 12Q50 44 88 10"])]
    : kind === "lumieres" ? ["8 4 84 34", lights([[[12, 10, 50, 40, 88, 8], 6]])]
    : ["-17 -4 34 34", ORN[kind] ? ORN[kind](color) : ""];
  // Only the gradients this icon uses (a tray and a memory board hold many icons).
  const defs = [...art.matchAll(/url\(#(sp-[a-z]+)\)/g)].map(m => DEFS.match(new RegExp(`<(radial|linear)Gradient id="${m[1]}"[\\s\\S]*?</\\1Gradient>`))?.[0] || "").join("");
  return `<svg viewBox="${vb}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${defs ? `<defs>${defs}</defs>` : ""}${art}</svg>`;
}
