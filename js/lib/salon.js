// The living room (day 8): scene, zones with slots, decoration icons. No DOM here (validate.mjs imports it).
export const VB = [0, 0, 400, 300];

// Slots where a decoration can go, by zone. x, y = centre in scene units.
export const ZONES = {
  fenetre: { label: "la fenêtre", slots: [[48, 68], [82, 68], [48, 108], [82, 108]] },
  porte: { label: "la porte", slots: [[368, 110]] },
  cheminee: { label: "la cheminée", slots: [[184, 136], [215, 136], [246, 136]] },
  mur: { label: "le mur", slots: [[215, 72], [140, 40], [250, 30]] },
  etagere: { label: "l'étagère", slots: [[287, 62], [318, 62]] },
  canape: { label: "le canapé", slots: [[45, 190], [90, 190]] },
  table: { label: "la table basse", slots: [[160, 246], [196, 246]] },
  "cote-cheminee": { label: "à côté de la cheminée", slots: [[144, 210]] },
  sapin: { label: "sous le sapin", slots: [[296, 222], [326, 226]] },
  tapis: { label: "le tapis", slots: [[240, 272], [276, 272]] },
};
export const SLOTS = Object.entries(ZONES).flatMap(([zone, z]) => z.slots.map(([x, y], i) => ({ id: `${zone}-${i}`, zone, x, y })));
export const slotById = id => SLOTS.find(s => s.id === id);

// Decoration icons, viewBox 0 0 40 40.
export const ICONS = {
  nappe: `<path d="M4 10h32l-2 20q-2 4-4 0-2 4-4 0-2 4-4 0-2 4-4 0-2 4-4 0-2 4-4 0-2 4-4 0Z" fill="#c8323e"/><path d="M8 10v20M16 10v20M24 10v20M32 10v20M4 16h32M4 23h31" stroke="#fff" stroke-width="1.6" opacity=".7"/>`,
  couronne: `<circle cx="20" cy="20" r="12" fill="none" stroke="#2c7a4b" stroke-width="8"/><circle cx="12" cy="14" r="2" fill="#d23545"/><circle cx="28" cy="27" r="2" fill="#d23545"/><circle cx="27" cy="12" r="1.8" fill="#e8b538"/><path d="M20 30l-6 7 6-3 6 3Z M14 28q6 -6 12 0q-6 6-12 0Z" fill="#d23545"/>`,
  guirlande: `<path d="M2 12 Q20 30 38 12" fill="none" stroke="#2b3a2e" stroke-width="1.8"/>${[[7, 17, "#ffd447"], [13, 21, "#ff5a6a"], [20, 22, "#59c3ff"], [27, 21, "#7be08a"], [33, 17, "#ff9bd2"]].map(([x, y, c]) => `<ellipse cx="${x}" cy="${y + 3}" rx="2.6" ry="3.6" fill="${c}"/>`).join("")}`,
  chaussettes: `<path d="M14 4h12v18l6 6q3 4-1 7-3 2-7-1l-11-9q-2-2-1-5Z" fill="#c8323e"/><rect x="13" y="3" width="14" height="7" rx="2" fill="#fff"/><path d="M19 22l3 3" stroke="#fff" stroke-width="2"/>`,
  bougie: `<rect x="14" y="14" width="12" height="22" rx="2" fill="#f6ead2" stroke="#c9b48a"/><path d="M20 14v-3" stroke="#333" stroke-width="1.5"/><path d="M20 2q5 6 0 10q-5-4 0-10Z" fill="#ffb020"/><path d="M20 6q2 3 0 5q-2-2 0-5Z" fill="#fff3a0"/>`,
  plaid: `<path d="M4 10h32v20H4Z" fill="#b52f3a"/><path d="M4 16h32M4 24h32M12 10v20M28 10v20" stroke="#15203c" stroke-width="2.4" opacity=".5"/><path d="M4 30l3 5M9 30l3 5M14 30l3 5M19 30l3 5M24 30l3 5M29 30l3 5" stroke="#b52f3a" stroke-width="1.5"/>`,
  coussin: `<path d="M6 8q14 4 28 0q-4 12 0 24q-14-4-28 0q4-12 0-24Z" fill="#2f9a5c"/><circle cx="20" cy="20" r="5" fill="none" stroke="#fff" stroke-width="2"/><path d="M20 13v14M13 20h14" stroke="#fff" stroke-width="1.4"/>`,
  creche: `<path d="M4 18 20 6l16 12" fill="none" stroke="#7a4b2a" stroke-width="3" stroke-linejoin="round"/><path d="M8 16v20h24V16" fill="#c99a6b"/><path d="M10 36h20" stroke="#7a4b2a" stroke-width="2"/><circle cx="15" cy="25" r="3" fill="#f1d3b0"/><path d="M11 36q4-10 8 0Z" fill="#2f6fd6"/><circle cx="26" cy="25" r="3" fill="#f1d3b0"/><path d="M22 36q4-10 8 0Z" fill="#8a5a3a"/><path d="M20 1l1.2 2.6 2.8.2-2.2 1.8.8 2.8-2.6-1.6-2.4 1.6.8-2.8L16 3.8l2.8-.2Z" fill="#e8b538"/>`,
  rideaux: `<rect x="3" y="3" width="34" height="3" rx="1.5" fill="#7a4b2a"/><path d="M5 6h12q-2 14 2 30H5Z" fill="#b52f3a"/><path d="M35 6H23q2 14-2 30h14Z" fill="#b52f3a"/><path d="M8 20h8M24 20h8" stroke="#e8b538" stroke-width="2"/>`,
  crochet: `<circle cx="20" cy="20" r="12" fill="none" stroke="#f3f0ea" stroke-width="7"/><circle cx="20" cy="20" r="12" fill="none" stroke="#c9c2b4" stroke-width="7" stroke-dasharray="2 3"/><circle cx="14" cy="11" r="2.4" fill="#d23545"/><circle cx="29" cy="24" r="2.4" fill="#2f9a5c"/><circle cx="12" cy="27" r="2.4" fill="#e8b538"/>`,
  boule: `<rect x="17" y="4" width="6" height="5" rx="1" fill="#e8b538"/><circle cx="20" cy="22" r="13" fill="#d23545"/><path d="M12 17q4-5 9-5" stroke="#fff" stroke-width="2" fill="none" opacity=".7"/>`,
  cadeau: `<rect x="5" y="14" width="30" height="22" rx="2" fill="#2f6fd6"/><rect x="3" y="10" width="34" height="7" rx="2" fill="#3b7fe6"/><path d="M20 10v26" stroke="#e8b538" stroke-width="4"/><path d="M20 10q-9-8-10-1 1 3 10 1q9 2 10-1-1-7-10 1Z" fill="#e8b538"/>`,
  photo: `<rect x="5" y="5" width="30" height="30" rx="2" fill="#8a5a3a"/><rect x="10" y="10" width="20" height="20" fill="#cfe3f1"/><circle cx="20" cy="17" r="4" fill="#f1d3b0"/><path d="M12 30q8-12 16 0Z" fill="#d23545"/>`,
  flocons: `<g stroke="#8fc3f2" stroke-width="2.4" stroke-linecap="round"><path d="M20 3v34M5 11.5l30 17M5 28.5l30-17"/><path d="M16 6l4 4 4-4M16 34l4-4 4 4M5 17l5-1-1-5M35 23l-5 1 1 5M9 29l1-5-5-1M31 11l-1 5 5 1"/></g>`,
};
export const KINDS = Object.keys(ICONS);
export const icon = (k, size = 40) => `<svg viewBox="0 0 40 40" width="${size}" height="${size}" aria-hidden="true">${ICONS[k] || ""}</svg>`;

/** The room; `placed` = { slotId: kind }. */
export function salon(placed = {}) {
  const deco = Object.entries(placed).map(([id, k]) => {
    const s = slotById(id); if (!s || !ICONS[k]) return "";
    const z = k === "rideaux" || k === "nappe" ? 40 : 32;
    return `<svg x="${s.x - z / 2}" y="${s.y - z / 2}" width="${z}" height="${z}" viewBox="0 0 40 40">${ICONS[k]}</svg>`;
  }).join("");
  return `<svg viewBox="${VB.join(" ")}" role="img" aria-label="Le salon">
  <rect width="400" height="210" fill="#f1dfc0"/>
  <path d="M0 0h400v210H0Z" fill="url(#sal-wp)" opacity=".35"/>
  <defs><pattern id="sal-wp" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M12 4l2 4-2 4-2-4Z" fill="#d9bf95"/></pattern></defs>
  <rect y="208" width="400" height="92" fill="#b9875a"/>
  <path d="M0 232h400M0 258h400M0 284h400" stroke="#a67449" stroke-width="2"/>
  <ellipse cx="225" cy="270" rx="110" ry="24" fill="#a8333d"/><ellipse cx="225" cy="270" rx="96" ry="18" fill="none" stroke="#e8c27a" stroke-width="2" stroke-dasharray="5 4"/>
  <!-- window -->
  <rect x="22" y="38" width="86" height="96" rx="4" fill="#fff" stroke="#8a5a3a" stroke-width="4"/>
  <rect x="28" y="44" width="74" height="84" fill="#1f3463"/><path d="M65 44v84M28 86h74" stroke="#fff" stroke-width="4"/>
  <circle cx="44" cy="58" r="1.5" fill="#fff"/><circle cx="88" cy="66" r="1.2" fill="#fff"/><circle cx="52" cy="104" r="1.4" fill="#fff"/><circle cx="90" cy="110" r="1.6" fill="#fff"/>
  <!-- door -->
  <rect x="346" y="64" width="46" height="146" rx="3" fill="#8a5a3a"/><rect x="352" y="72" width="34" height="56" rx="2" fill="#9c6a44"/><rect x="352" y="136" width="34" height="64" rx="2" fill="#9c6a44"/><circle cx="384" cy="142" r="3" fill="#e8b538"/>
  <!-- shelf -->
  <rect x="270" y="74" width="64" height="6" rx="2" fill="#7a4b2a"/><path d="M278 80v8M326 80v8" stroke="#7a4b2a" stroke-width="3"/>
  <!-- fireplace -->
  <rect x="166" y="118" width="98" height="92" fill="#c46a4a"/><path d="M166 140h98M166 162h98M166 184h98M190 118v22M240 118v22M178 140v22M215 140v22M252 140v22M190 162v22M240 162v22" stroke="#a85538" stroke-width="1.5"/>
  <rect x="158" y="112" width="114" height="10" rx="2" fill="#7a4b2a"/>
  <path d="M188 210v-38q27-26 54 0v38Z" fill="#2a1c18"/><path d="M200 208q6-26 15-8 8-20 15 8Z" fill="#ff8a2a"/><path d="M207 208q5-14 8-4 4-10 8 4Z" fill="#ffd447"/>
  <!-- tree -->
  <path d="M311 86l-26 54h12l-18 34h14l-16 32h68l-16-32h14l-18-34h12Z" fill="#2c7a4b"/><rect x="306" y="204" width="10" height="8" fill="#7a4b2a"/><path d="M311 80l2.5 5 5.5.5-4 3.6 1.2 5.4-5.2-3-5 3 1.2-5.4-4-3.6 5.5-.5Z" fill="#e8b538"/>
  <!-- sofa -->
  <rect x="10" y="168" width="128" height="40" rx="10" fill="#3b5f8f"/><rect x="18" y="182" width="112" height="26" rx="6" fill="#4a72a8"/><rect x="4" y="176" width="16" height="42" rx="6" fill="#3b5f8f"/><rect x="128" y="176" width="16" height="42" rx="6" fill="#3b5f8f"/><path d="M14 218v6M134 218v6" stroke="#2a1c18" stroke-width="4"/>
  <!-- coffee table -->
  <rect x="134" y="250" width="88" height="8" rx="3" fill="#7a4b2a"/><path d="M142 258v14M214 258v14" stroke="#5e3a20" stroke-width="5"/>
  ${deco}
</svg>`;
}
