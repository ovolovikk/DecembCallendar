export const LEVELS = { a2b1: "A2–B1", b2c1: "B2–C1" };
export const CODE_RE = /^[A-Za-z0-9_-]{16,64}$/;

/** Returns a clean result object, or a string naming the bad field. */
export function validateResult(b) {
  if (!b || typeof b !== "object" || Array.isArray(b)) return "body";
  const { code, level, day, stars, errors = 0, late = false, answers } = b;
  if (typeof code !== "string" || !CODE_RE.test(code)) return "code";
  if (!Object.hasOwn(LEVELS, level)) return "level";
  if (!Number.isInteger(day) || day < 1 || day > 24) return "day";
  if (!Number.isInteger(stars) || stars < 1 || stars > 3) return "stars";
  if (!Number.isInteger(errors) || errors < 0 || errors > 9999) return "errors";
  if (typeof late !== "boolean") return "late";
  let clean = null;
  if (answers != null) {
    if (!Array.isArray(answers) || answers.length > 5) return "answers";
    clean = [];
    for (const a of answers) {
      if (!a || typeof a.text !== "string" || a.text.length > 4000) return "answers";
      if (a.label != null && (typeof a.label !== "string" || a.label.length > 120)) return "answers";
      if (a.text.trim()) clean.push({ label: a.label?.trim() || "", text: a.text.trim() });
    }
    if (!clean.length) clean = null;
  }
  return { code, level, day, stars, errors, late, answers: clean };
}
