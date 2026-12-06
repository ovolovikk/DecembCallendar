// Song lyrics: find the gap words (no DOM, also used by scripts/validate.mjs).
export const norm = s => String(s || "").replace(/[’ʼ]/g, "'").replace(/[.,!?;:«»"]/g, "").replace(/\s+/g, " ").trim().toLowerCase();
const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Lyrics split into lines of parts: strings and { gap: index }. */
export function markGaps(text, gaps) {
  let t = String(text).replace(/\r/g, "");
  const marks = [];
  gaps.forEach((g, i) => {
    const re = new RegExp(`(^|[^\\p{L}'’])(${reEsc(g.word)})(?![\\p{L}])`, "iu");
    const m = re.exec(t.replace(/\u0000\d+\u0000/g, s => "#".repeat(s.length)));
    if (!m) { marks.push(null); return; }
    const at = m.index + m[1].length;
    t = t.slice(0, at) + `\u0000${i}\u0000` + t.slice(at + m[2].length);
    marks.push(m[2]);
  });
  const lines = t.split("\n").map(l => l.split(/\u0000(\d+)\u0000/).map((p, k) => (k % 2 ? { gap: Number(p) } : p)).filter(p => p !== ""));
  return { lines, found: marks };
}

