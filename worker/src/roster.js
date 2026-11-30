// Level by roster: the teacher's A2–B1 students are listed by @username in the A2_STUDENTS secret
// (comma-separated); every other student is B2–C1. With the secret unset, nothing is overridden
// and the level comes from the link the student opened (prefs) as before.
const names = v => String(v || "").split(",").map(s => s.trim().replace(/^@/, "").toLowerCase()).filter(Boolean);

/** "a2b1" / "b2c1" from the roster, or null when there is no roster. */
export function rosterLevel(env, username) {
  const a2 = names(env.A2_STUDENTS);
  if (!a2.length) return null;
  return a2.includes(String(username || "").replace(/^@/, "").toLowerCase()) ? "a2b1" : "b2c1";
}
