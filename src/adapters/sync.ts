// Biometrics sync: pull from any BiometricsSource, dedupe per type-per-day, and
// append normalized events to the store so the engine can use them.

import { appendEvent, getAllEvents, getMeta, setMeta } from '../storage/repo';
import { toEvent, type BiometricsSource, type NormalizedReading } from './biometrics';

const DAY = 24 * 60 * 60 * 1000;
const LAST_SYNC_KEY = 'biometricsLastSync';

/** One value per metric per day: key = `${type}:${startOfDay}`. */
export function dayKey(type: string, ts: number): string {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return `${type}:${d.getTime()}`;
}

/** Keep only readings whose (type, day) isn't already present. Pure + testable. */
export function filterNewReadings(readings: NormalizedReading[], existingKeys: Iterable<string>): NormalizedReading[] {
  const seen = new Set(existingKeys);
  const out: NormalizedReading[] = [];
  for (const r of readings) {
    const k = dayKey(r.type, r.ts);
    if (!seen.has(k)) {
      seen.add(k);
      out.push(r);
    }
  }
  return out;
}

export interface SyncResult { added: number; fetched: number }

export async function syncBiometrics(source: BiometricsSource, now = Date.now()): Promise<SyncResult> {
  const since = (await getMeta<number>(LAST_SYNC_KEY)) ?? now - 30 * DAY;
  const readings = await source.fetchSince(since);

  const existing = await getAllEvents();
  const keys = existing
    .filter((e): e is Extract<typeof e, { kind: 'biometric' }> => e.kind === 'biometric')
    .map((e) => dayKey(e.type, e.ts));

  const fresh = filterNewReadings(readings, keys);
  for (const r of fresh) await appendEvent(toEvent(r));
  await setMeta(LAST_SYNC_KEY, now);
  return { added: fresh.length, fetched: readings.length };
}
