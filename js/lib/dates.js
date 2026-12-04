// Date logic. ?date=YYYY-MM-DD (noon) or ?date=YYYY-MM-DDTHH:MM overrides the device clock.
export function parseDateParam(v) {
  if (!v) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?$/.exec(v.trim());
  if (!m) return null;
  const [y, mo, d] = [m[1], m[2], m[3]].map(Number);
  const h = m[4] ? Number(m[4]) : 12, mi = m[5] ? Number(m[5]) : 0;
  const dt = new Date(y, mo - 1, d, h, mi);
  return isNaN(dt) ? null : dt;
}

export function makeClock(dateParam) {
  const fixed = parseDateParam(dateParam);
  return () => (fixed ? new Date(fixed) : new Date());
}

/** Day N opens at 00:00 on N December of `year`. */
export const opensAt = (year, day) => new Date(year, 11, day, 0, 0, 0);
/** Finishing before 03:00 the next morning counts as on time. */
export const onTimeUntil = (year, day) => new Date(year, 11, day + 1, 3, 0, 0);

export const isUnlocked = (now, year, day) => now >= opensAt(year, day);
export const isOnTime = (now, year, day) => now < onTimeUntil(year, day);
/** Day number if `now` is in December of `year`, else 0. */
export const todayDay = (now, year) => (now.getFullYear() === year && now.getMonth() === 11 ? now.getDate() : 0);

/** Stars from the share of items right on the first try: 80 %+ → 3, 60 %+ → 2, else 1. */
export const starsFor = (right, total) => {
  const p = total ? right / total : 1;
  return p >= 0.8 ? 3 : p >= 0.6 ? 2 : 1;
};
