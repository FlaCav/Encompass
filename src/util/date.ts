// Local-day helpers. "Today" is always derived from the current clock at call
// time — never cached — so the view stays correct across midnight / app resume.

/** Local midnight (start of day) for a given time, default now. */
export function startOfDay(now: number = Date.now()): number {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** True if two timestamps fall on the same local calendar day. */
export function isSameDay(a: number, b: number): boolean {
  return startOfDay(a) === startOfDay(b);
}

/** True if ts is on the same local day as `now`. */
export function isToday(ts: number, now: number = Date.now()): boolean {
  return isSameDay(ts, now);
}
