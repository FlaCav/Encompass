// "What should I train today?" — pure muscle-balance engine. See docs/TRAINING.md §4.
// Reads the rolling workout log (last ~7 days) and recommends under-served,
// recovered muscle groups while suppressing those still recovering.

import type { Event } from '../engine/types';
import type { Muscle } from './types';

export const MUSCLES: Muscle[] = [
  'chest', 'back', 'lats', 'shoulders', 'rear_delts', 'biceps', 'triceps',
  'quads', 'hamstrings', 'glutes', 'calves', 'abs',
];

const HOUR = 60 * 60 * 1000;
const WEEK = 7 * 24 * HOUR;
export const TARGET_WEEKLY_SETS = 12;
export const RECOVERY_HOURS = 48;

export type MuscleStatus = 'recommended' | 'recovering' | 'on_track';

export interface MuscleRecommendation {
  muscle: Muscle;
  setsThisWeek: number;
  hoursSince: number; // Infinity if never trained in window
  status: MuscleStatus;
  reason: string;
}

export function recommendFocus(events: Event[], now = Date.now()): MuscleRecommendation[] {
  const workouts = events.filter(
    (e): e is Extract<Event, { kind: 'workout' }> => e.kind === 'workout' && e.ts >= now - WEEK,
  );

  const recs: MuscleRecommendation[] = MUSCLES.map((muscle) => {
    const touching = workouts.filter((w) => w.muscles.includes(muscle));
    const setsThisWeek = touching.reduce((sum, w) => sum + w.sets, 0);
    const lastTs = touching.length ? Math.max(...touching.map((w) => w.ts)) : undefined;
    const hoursSince = lastTs === undefined ? Infinity : (now - lastTs) / HOUR;

    let status: MuscleStatus;
    let reason: string;
    if (hoursSince < RECOVERY_HOURS) {
      status = 'recovering';
      reason = `trained ${Math.round(hoursSince)}h ago — let it recover`;
    } else if (setsThisWeek < TARGET_WEEKLY_SETS) {
      status = 'recommended';
      reason = lastTs === undefined
        ? 'not trained recently'
        : `${setsThisWeek}/${TARGET_WEEKLY_SETS} sets this week`;
    } else {
      status = 'on_track';
      reason = `${setsThisWeek} sets this week — on track`;
    }
    return { muscle, setsThisWeek, hoursSince, status, reason };
  });

  // Rank: recommended first (biggest deficit, then longest since trained),
  // then recovering, then on_track.
  const order: Record<MuscleStatus, number> = { recommended: 0, recovering: 1, on_track: 2 };
  return recs.sort((a, b) => {
    if (order[a.status] !== order[b.status]) return order[a.status] - order[b.status];
    const deficit = (TARGET_WEEKLY_SETS - a.setsThisWeek) - (TARGET_WEEKLY_SETS - b.setsThisWeek);
    if (deficit !== 0) return -deficit;
    return b.hoursSince - a.hoursSince;
  });
}

/** Convenience: the muscles to pre-highlight as "train these today". */
export function recommendedMuscles(recs: MuscleRecommendation[]): Muscle[] {
  return recs.filter((r) => r.status === 'recommended').map((r) => r.muscle);
}
