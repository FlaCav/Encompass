import { describe, expect, it } from 'vitest';
import { RECOVERY_HOURS, recommendFocus, recommendedMuscles } from './balance';
import type { Event } from '../engine/types';

const HOUR = 60 * 60 * 1000;
const now = Date.now();

function workout(muscles: string[], sets: number, hoursAgo: number): Event {
  return { kind: 'workout', muscles, sets, ts: now - hoursAgo * HOUR };
}

describe('recommendFocus', () => {
  it('marks a recently-trained muscle as recovering', () => {
    const recs = recommendFocus([workout(['chest'], 3, 10)], now);
    const chest = recs.find((r) => r.muscle === 'chest')!;
    expect(chest.status).toBe('recovering');
    expect(recommendedMuscles(recs)).not.toContain('chest');
  });

  it('recommends an untrained muscle', () => {
    const recs = recommendFocus([workout(['chest'], 3, 10)], now);
    expect(recommendedMuscles(recs)).toContain('back');
  });

  it('marks a high-volume, recovered muscle as on_track', () => {
    // 15 sets, last trained 72h ago (recovered) -> over the 12-set target.
    const recs = recommendFocus(
      [workout(['quads'], 9, 72), workout(['quads'], 6, 96)],
      now,
    );
    const quads = recs.find((r) => r.muscle === 'quads')!;
    expect(quads.setsThisWeek).toBe(15);
    expect(quads.status).toBe('on_track');
  });

  it('ranks recommended muscles before recovering ones', () => {
    const recs = recommendFocus([workout(['chest'], 3, RECOVERY_HOURS - 5)], now);
    expect(recs[0].status).toBe('recommended');
    expect(recs[recs.length - 1].status === 'recovering' || recs[recs.length - 1].status === 'on_track').toBe(true);
  });

  it('ignores workouts older than a week', () => {
    const recs = recommendFocus([workout(['chest'], 5, 24 * 9)], now);
    const chest = recs.find((r) => r.muscle === 'chest')!;
    expect(chest.setsThisWeek).toBe(0);
    expect(chest.status).toBe('recommended');
  });
});
