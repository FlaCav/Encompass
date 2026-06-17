import { describe, expect, it } from 'vitest';
import { authorizeUrl, mapActivity, mapMeasures } from './withings';
import { dayKey, filterNewReadings } from './sync';
import type { NormalizedReading } from './biometrics';

describe('withings mappers', () => {
  it('maps weight measures with unit scaling', () => {
    const r = mapMeasures({ body: { measuregrps: [{ date: 1700000000, measures: [{ value: 825, type: 1, unit: -1 }] }] } });
    expect(r).toHaveLength(1);
    expect(r[0].type).toBe('weight');
    expect(r[0].value).toBeCloseTo(82.5, 5); // 825 * 10^-1
    expect(r[0].ts).toBe(1700000000 * 1000);
  });

  it('ignores non-weight measure types', () => {
    const r = mapMeasures({ body: { measuregrps: [{ date: 1, measures: [{ value: 60, type: 9, unit: 0 }] }] } });
    expect(r).toHaveLength(0);
  });

  it('maps activity steps and active minutes', () => {
    const r = mapActivity({ body: { activities: [{ date: '2026-01-02', steps: 8000, soft: 600, moderate: 300, intense: 0 }] } });
    expect(r.find((x) => x.type === 'steps')?.value).toBe(8000);
    expect(r.find((x) => x.type === 'active_min')?.value).toBe(15); // 900s -> 15min
  });

  it('builds an authorize URL with scope and redirect', () => {
    const u = authorizeUrl('abc', 'https://app.example/cb', 'xyz');
    expect(u).toContain('client_id=abc');
    expect(u).toContain('user.metrics');
    expect(u).toContain(encodeURIComponent('https://app.example/cb'));
  });
});

describe('sync dedupe', () => {
  const read = (type: NormalizedReading['type'], value: number, ts: number): NormalizedReading => ({ source: 'withings', type, value, unit: 'x', ts });

  it('drops readings already present for that type+day', () => {
    const t = new Date('2026-01-02T08:00:00').getTime();
    const existing = [dayKey('weight', t)];
    const fresh = filterNewReadings([read('weight', 82, t), read('steps', 7000, t)], existing);
    expect(fresh.map((r) => r.type)).toEqual(['steps']);
  });

  it('collapses two same-day readings of one type to the first', () => {
    const t1 = new Date('2026-01-02T08:00:00').getTime();
    const t2 = new Date('2026-01-02T20:00:00').getTime();
    const fresh = filterNewReadings([read('weight', 82, t1), read('weight', 81, t2)], []);
    expect(fresh).toHaveLength(1);
  });
});
