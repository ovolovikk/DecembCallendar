// The Yule log to decorate (day 21): scene, zones with slots, sticker icons. Same exports as lib/salon.js.
// No DOM here (validate.mjs imports it).
export const VB = [0, 0, 400, 260];

// x, y = centre in scene units. "only": slots for that sticker alone (the icing sugar is a layer under the others).
export const ZONES = {
  sucre: { label: "la bûche", only: "sucre", slots: [[112, 148], [196, 148], [280, 148]] },
  devant: { label: "devant, le long de la bûche", slots: [[80, 208], [140, 214], [200, 216], [260, 214], [320, 208]] },
  dessus: { label: "le dessus", slots: [[92, 84], [146, 82], [254, 82]] },
  centre: { label: "le dessus, au centre", slots: [[200, 82]] },
  gauche: { label: "l'extrémité gauche", slots: [[52, 148]] },
  droite: { label: "l'extrémité droite", slots: [[344, 148]] },
  "dessus-droite": { label: "le dessus, à droite", slots: [[308, 84]] },
};
export const SLOTS = Object.entries(ZONES).flatMap(([zone, z]) => z.slots.map(([x, y], i) => ({ id: `${zone}-${i}`, zone, x, y, only: z.only })));
export const slotById = id => SLOTS.find(s => s.id === id);

// viewBox 0 0 40 40.
export const ICONS = {
  houx: `<path d="M19 22C13 23 9 20 8 17 6 18 3 17 2 14 5 14 6 12 5 9 9 10 11 9 12 6 14 9 17 9 19 8 18 12 21 15 19 22Z" fill="#2c7a4b"/><path d="M21 22C27 23 31 20 32 17 34 18 37 17 38 14 35 14 34 12 35 9 31 10 29 9 28 6 26 9 23 9 21 8 22 12 19 15 21 22Z" fill="#35935b"/><path d="M19 21 6 10M21 21 34 10" stroke="#1d5635" stroke-width="1.2"/><circle cx="15" cy="26" r="5" fill="#d23545"/><circle cx="25" cy="26" r="5" fill="#c02a3a"/><circle cx="20" cy="33" r="5" fill="#d23545"/><circle cx="13.500" cy="24.500" r="1.300" fill="#fff" opacity=".8"/><circle cx="18.500" cy="31.500" r="1.300" fill="#fff" opacity=".8"/>`,
  champignon: `<path d="M15 20h10l2 14q-7 4-14 0Z" fill="#fbf3e4" stroke="#d8c6a3"/><path d="M3 21Q5 5 20 5t17 16q-17 6-34 0Z" fill="#f2d9b0" stroke="#c99f66"/><path d="M8 17Q11 9 19 8" stroke="#fff" stroke-width="2.400" fill="none" stroke-linecap="round"/><g fill="#8a5a3a" opacity=".55"><circle cx="24" cy="12" r="1.300"/><circle cx="29" cy="16" r="1.300"/><circle cx="18" cy="15" r="1.200"/></g>`,
  sucre: `<path d="M11 14h18l-3 22H14Z" fill="#dfe6ee" stroke="#9fb0c3"/><path d="M10 14q0-9 10-9t10 9Z" fill="#b8c5d4"/><g fill="#5d6f85"><circle cx="16" cy="11" r="1"/><circle cx="20" cy="9" r="1"/><circle cx="24" cy="11" r="1"/></g><path d="M14 22h12l-2 12h-8Z" fill="#fff"/>`,
  framboise: `<path d="M20 37Q6 28 8 17q12-8 24 0 2 11-12 20Z" fill="#c9284e"/><g fill="#e4537a"><circle cx="14" cy="18" r="3"/><circle cx="20" cy="17" r="3"/><circle cx="26" cy="18" r="3"/><circle cx="17" cy="24" r="3"/><circle cx="23" cy="24" r="3"/><circle cx="20" cy="30" r="3"/></g><path d="M20 14 11 10l6-1 3-6 3 6 6 1Z" fill="#3c9a5f"/>`,
  pepite: `<g fill="#4a2716" stroke="#f1dcc0" stroke-width="1"><path d="M6 20q0-8 6-10 6 2 6 10-6 4-12 0Z"/><path d="M22 16q0-8 6-10 6 2 6 10-6 4-12 0Z"/><path d="M14 35q0-8 6-10 6 2 6 10-6 4-12 0Z"/></g>`,
  bougie: `<rect x="15" y="15" width="10" height="23" rx="2" fill="#d23545"/><path d="M15 21l10-4M15 28l10-4M15 35l10-4" stroke="#fff" stroke-width="2"/><path d="M20 15v-3" stroke="#333" stroke-width="1.500"/><path d="M20 2q5 6 0 11q-5-5 0-11Z" fill="#ffb020"/><path d="M20 7q2 3 0 5q-2-2 0-5Z" fill="#fff3a0"/>`,
  etoile: `<path d="M20 3l5 11 12 1.300-9 8 2.600 12L20 29.200 9.400 35.300l2.600-12-9-8L15 14Z" fill="#f6d46b" stroke="#d9a92e" stroke-width="1.500" stroke-linejoin="round"/><g fill="#fff"><circle cx="17" cy="17" r="1"/><circle cx="23" cy="20" r="1"/><circle cx="19" cy="24" r="1"/></g>`,
};
export const KINDS = Object.keys(ICONS);
export const icon = (k, size = 40) => `<svg viewBox="0 0 40 40" width="${size}" height="${size}" aria-hidden="true">${ICONS[k] || ""}</svg>`;

// Icing sugar on one third of the log.
const dust = cx => {
  let dots = "";
  for (let i = 0; i < 34; i++) dots += `<circle cx="${cx - 42 + (i * 37) % 85}" cy="${104 + (i * 23) % 40}" r="${1 + (i % 3) * .5}"/>`;
  return `<g fill="#fff" class="bu-dust"><path d="M${cx - 43} 100h86v12q-11 9-21 1-11 10-22 1-11 8-22 0-10 8-21-2Z" opacity=".93"/><g opacity=".9">${dots}</g></g>`;
};

/** The log; `placed` = { slotId: kind }. */
export function scene(placed = {}) {
  const all = Object.entries(placed).map(([id, k]) => ({ s: slotById(id), k })).filter(x => x.s && ICONS[x.k]);
  const sugar = all.filter(x => x.k === "sucre").map(x => dust(x.s.x)).join("");
  const deco = all.filter(x => x.k !== "sucre").sort((a, b) => a.s.y - b.s.y).map(({ s, k }) => {
    const z = { bougie: 52, houx: 44, framboise: 30, pepite: 30 }[k] || 38;
    const y = s.y < 100 ? 104 - z : s.y - z / 2; // on top: standing on the log
    return `<svg x="${s.x - z / 2}" y="${y}" width="${z}" height="${z}" viewBox="0 0 40 40">${ICONS[k]}</svg>`;
  }).join("");
  return `<svg viewBox="${VB.join(" ")}" role="img" aria-label="La bûche sur une assiette">
  <rect width="400" height="260" fill="#f3e2c4"/><rect y="168" width="400" height="92" fill="#a8333d"/><path d="M0 172h400" stroke="#e8c27a" stroke-width="2" stroke-dasharray="6 5"/>
  <ellipse cx="200" cy="204" rx="192" ry="46" fill="#7d2029" opacity=".5"/><ellipse cx="200" cy="198" rx="190" ry="45" fill="#fff"/><ellipse cx="200" cy="196" rx="168" ry="35" fill="none" stroke="#e0c684" stroke-width="2"/>
  <path d="M52 100H344V196H52Q30 190 30 148T52 100Z" fill="#6b3a20"/>
  <g stroke="#4f2813" stroke-width="3" fill="none" stroke-linecap="round"><path d="M46 122q60 8 120 0t150 2"/><path d="M42 140q80-8 150 2t128-4"/><path d="M42 158q50 8 130 0t150 4"/><path d="M48 176q90-8 160 2t110-4"/></g>
  <path d="M54 108q140-6 280 0" stroke="#8d5432" stroke-width="4" fill="none" stroke-linecap="round"/>
  <ellipse cx="344" cy="148" rx="26" ry="48" fill="#e9c58f" stroke="#6b3a20" stroke-width="6"/>
  <path d="M344 148q6-8 9 2t-9 15q-14-2-12-20t15-20q16 4 15 26t-17 30" fill="none" stroke="#6b3a20" stroke-width="4" stroke-linecap="round"/>
  ${sugar}${deco}
</svg>`;
}
