import type { BiometricType, Event } from '../engine/types';

/**
 * Every wearable source normalizes to this one shape. The engine only ever sees
 * NormalizedReading -> Event, so it never knows or cares which device produced it.
 * Adding/swapping a source is a config change, not an engine change.
 */
export interface NormalizedReading {
  source: string; // 'withings' | 'terra:garmin' | 'healthkit' | ...
  type: BiometricType;
  value: number;
  unit: string;
  ts: number;
}

export interface BiometricsSource {
  readonly name: string;
  /** Pull readings since `sinceTs` (cloud APIs) or drain a buffer (push/webhook). */
  fetchSince(sinceTs: number): Promise<NormalizedReading[]>;
}

/** Convert a normalized reading into the engine's append-only Event. */
export function toEvent(r: NormalizedReading): Extract<Event, { kind: 'biometric' }> {
  return { kind: 'biometric', type: r.type, value: r.value, ts: r.ts };
}
