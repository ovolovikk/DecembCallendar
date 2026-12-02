// The 24 gifts under the tree. Each gift is drawn from a small spec (size, wrapping, pattern);
// its state (closed / open / done) only changes the lid, the bow and the badge.

const WRAP = {
  red: ["#c9304a", "#ffe3a3"], green: ["#2f7d58", "#fff1d6"], cream: ["#f4ead8", "#c9304a"],
  blue: ["#3f6398", "#ffd98a"], gold: ["#e3a83b", "#8f1830"],
};

// day: [w, h, wrap, pattern, desktop grid "col row", phone grid "col row"] — spans follow w/h.
export const GIFTS = {
  1: [1, 2, "red", "v", "1 1", "3 1"], 2: [1, 2, "green", "h", "1 3", "6 1"],
  3: [2, 1, "cream", "s", "2 1", "1 1"], 4: [2, 2, "blue", "d", "2 2", "4 1"],
  5: [1, 1, "gold", "v", "2 4", "3 3"], 6: [1, 1, "green", "h", "3 4", "6 3"],
  7: [2, 2, "blue", "s", "4 1", "1 2"], 8: [2, 1, "red", "d", "4 3", "4 3"],
  9: [1, 1, "cream", "v", "4 4", "1 6"], 10: [1, 1, "gold", "h", "5 4", "6 6"],
  11: [2, 1, "red", "s", "6 1", "5 4"], 12: [2, 2, "green", "d", "6 2", "3 4"],
  13: [1, 1, "blue", "v", "6 4", "1 7"], 14: [1, 1, "cream", "h", "7 4", "6 7"],
  15: [1, 2, "red", "s", "8 1", "1 4"], 16: [1, 1, "gold", "d", "8 3", "1 8"],
  17: [1, 1, "green", "v", "8 4", "2 8"], 18: [2, 2, "cream", "h", "9 1", "2 6"],
  19: [1, 1, "blue", "s", "9 3", "3 8"], 20: [1, 1, "red", "d", "9 4", "6 8"],
  21: [1, 2, "cream", "v", "10 3", "2 4"], 22: [2, 1, "green", "h", "11 1", "5 5"],
  23: [2, 1, "gold", "s", "11 2", "4 6"], 24: [2, 2, "blue", "d", "11 3", "4 7"],
};

/** CSS custom properties that place the gift in the desktop (--w*) and phone (--p*) grids. */
export function giftPlace(day) {
  const [w, h, , , wide, phone] = GIFTS[day];
  const [wc, wr] = wide.split(" "), [pc, pr] = phone.split(" ");
  return `--wc:${wc} / span ${w};--wr:${wr} / span ${h};--pc:${pc} / span ${w};--pr:${pr} / span ${h}`;
}

const line = (d, c, o = 0.38, sw = 4) =>
  `<path d="${d}" fill="none" stroke="${c}" stroke-width="${sw}" opacity="${o}" stroke-linecap="round" stroke-linejoin="round"/>`;

function pattern(kind, c, w, h, W, H) {
  let s = "";
  if (kind === "v") for (let x = 17; x <= W - 23; x += 15) s += line(`M${x} 33V${H - 9}`, c);
  if (kind === "h") for (let y = 43; y <= H - 15; y += 14) s += line(`M7 ${y}H${W - 17}`, c);
  if (kind === "s") {
    const cols = w === 1 ? 2 : 6, rows = h === 1 ? 2 : 6;
    for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
      const x = (r % 2 ? 34 : 21) + k * 28, y = 41 + r * 24;
      s += line(`M${x} ${y}v12M${x - 5} ${y + 3}l10 6M${x + 5} ${y + 3}l-10 6`, c, 0.7, 1.6);
    }
  }
  if (kind === "d") {
    const cols = w === 1 ? 3 : 8, rows = h === 1 ? 3 : 8;
    for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++)
      s += `<circle cx="${(r % 2 ? 28 : 19) + k * 20}" cy="${45 + r * 18}" r="3" fill="${c}" opacity=".55"/>`;
  }
  return s;
}

/**
 * SVG for one gift.
 * @param {number} day
 * @param {"closed"|"open"|"done"} state  open = lid lifted (started), done = lid lifted + check mark
 */
export function giftSvg(day, state = "closed") {
  const [w, h, wrap, kind] = GIFTS[day];
  const [body, acc] = WRAP[wrap];
  const W = 100 * w, H = 100 * h, fw = W - 24, cx = 7 + fw / 2, cy = 33 + (H - 42) / 2;
  const big = w === 2 && h === 2, r = big ? 26 : 20;
  const lifted = state !== "closed";
  const badge = state === "done"
    ? `<circle cx="${cx}" cy="${cy + 2}" r="${r}" fill="#e7f4ea" stroke="#d6a84a" stroke-width="2.5"/>` +
      `<text x="${cx}" y="${cy + (big ? 12 : 10)}" text-anchor="middle" font-family="Nunito,sans-serif" font-weight="800" font-size="${big ? 29 : 22}" fill="#1f6b45">✓</text>`
    : `<circle cx="${cx}" cy="${cy + 2}" r="${r}" fill="#fffdf6" stroke="#d6a84a" stroke-width="2.5"/>` +
      `<text x="${cx}" y="${cy + (big ? 12 : 10)}" text-anchor="middle" font-family="Nunito,sans-serif" font-weight="800" font-size="${big ? 29 : 22}" fill="#6e1025">${day}</text>`;
  return `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">` +
    `<ellipse cx="${W / 2 + 2}" cy="${H - 5}" rx="${W / 2 - 4}" ry="6" fill="#101838" opacity=".28"/>` +
    `<ellipse class="glow" cx="${cx}" cy="29" rx="${w === 1 ? 42 : 97}" ry="22" fill="#ffe27a"/>` +
    `<rect x="7" y="33" width="${fw}" height="${H - 42}" fill="${body}"/>` +
    `<path d="M${W - 17} 33l12-9v${H - 43}l-12 9Z" fill="${body}"/><path d="M${W - 17} 33l12-9v${H - 43}l-12 9Z" fill="#000" opacity=".32"/>` +
    pattern(kind, acc, w, h, W, H) +
    `<rect x="${cx - 7}" y="33" width="14" height="${H - 42}" fill="${acc}"/>` +
    (w === 2 || h === 2 ? `<rect x="7" y="${cy - 3}" width="${fw}" height="12" fill="${acc}"/>` : "") +
    `<g class="lid${lifted ? " up" : ""}">` +
      // Right side of the lid (without it the background showed through next to the lid).
      `<path d="M${W - 15} 24l12-9v14l-12 9Z" fill="${body}"/><path d="M${W - 15} 24l12-9v14l-12 9Z" fill="#000" opacity=".32"/>` +
      `<rect x="4" y="24" width="${W - 18}" height="14" rx="2" fill="${body}"/>` +
      `<path d="M4 24l12-9h${W - 18}l-12 9Z" fill="${body}"/><path d="M4 24l12-9h${W - 18}l-12 9Z" fill="#fff" opacity=".38"/>` +
      `<rect x="${cx - 7}" y="24" width="14" height="14" fill="${acc}"/>` +
      `<g class="bow"><path d="M${cx - 1} 20c-16-24-40-12-24 2c6 5 16 4 24-2ZM${cx + 1} 20c16-24 40-12 24 2c-6 5-16 4-24-2Z" fill="${acc}" stroke="#00000040" stroke-width="1.5" stroke-linejoin="round"/>` +
      `<circle cx="${cx}" cy="20" r="5" fill="${acc}"/></g>` +
    `</g>` + badge + `</svg>`;
}
