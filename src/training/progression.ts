// Deterministic load/rep progression. NO AI. See docs/TRAINING.md §7.
// This is core IP — keep it pure and well-tested (progression.test.ts).

import type { Exercise, ExerciseState, Muscle, PerformedExercise, Prescription } from './types';

const UPPER: Muscle[] = [
  'chest', 'back', 'lats', 'shoulders', 'rear_delts', 'biceps', 'triceps', 'forearms', 'abs', 'obliques',
];

/** Smallest practical plate jump: upper body progresses slower than lower. */
export function loadIncrement(ex: Exercise): number {
  const isUpper = ex.primaryMuscles.some((m) => UPPER.includes(m));
  return isUpper ? 2.5 : 5;
}

/** Round to the nearest 2.5 kg (typical smallest gym increment). */
export function roundToPlate(kg: number, step = 2.5): number {
  return Math.round(kg / step) * step;
}

/** Epley estimated 1RM from a single set. */
export function epley1RM(loadKg: number, reps: number): number {
  if (loadKg <= 0) return 0;
  return loadKg * (1 + reps / 30);
}

/** Best estimated 1RM across the sets performed. */
export function best1RM(perf: PerformedExercise): number {
  return perf.reps.reduce((best, reps) => Math.max(best, epley1RM(perf.loadKg, reps)), 0);
}

/**
 * Today's prescription for an exercise, given its prior state.
 * - No state  -> conservative default, flagged "new".
 * - Feedback + whether the top of the rep range was hit drives the load change.
 */
export function nextPrescription(
  ex: Exercise,
  state: ExerciseState | undefined,
  opts: { deload?: boolean } = {},
): Prescription {
  const base: Omit<Prescription, 'targetLoadKg' | 'isNew' | 'note'> = {
    exerciseId: ex.id,
    name: ex.name,
    sets: ex.defaultSets,
    repRange: ex.defaultRepRange,
    bodyweight: !!ex.bodyweight,
    modality: ex.modality,
    formVideoUrl: ex.formVideoUrl,
  };

  // Bodyweight / video: no load to advise; progress by reps.
  if (ex.bodyweight) {
    return {
      ...base,
      targetLoadKg: 0,
      isNew: !state,
      note: state ? 'Aim to beat last time’s reps.' : 'Bodyweight — find your rep baseline.',
    };
  }

  if (!state) {
    return {
      ...base,
      targetLoadKg: ex.startingLoadKg ?? 0,
      isNew: true,
      note: 'New exercise — pick a comfortable weight and note how it feels.',
    };
  }

  const inc = loadIncrement(ex);
  const [, high] = ex.defaultRepRange;
  const hitTop = state.lastReps.length > 0 && state.lastReps.every((r) => r >= high);

  let load: number;
  let note: string;
  if (state.lastFeedback === 'too_easy' || (state.lastFeedback === 'just_right' && hitTop)) {
    load = state.lastLoadKg + inc;
    note = `Progressing +${inc} kg from last time.`;
  } else if (state.lastFeedback === 'just_right') {
    load = state.lastLoadKg;
    note = 'Same weight — aim for more reps this time.';
  } else {
    load = roundToPlate(state.lastLoadKg * 0.92);
    note = 'Backing off ~8% after last session felt too heavy.';
  }

  let sets = ex.defaultSets;
  if (opts.deload) {
    load = roundToPlate(load * 0.9);
    sets = Math.max(1, ex.defaultSets - 1);
    note = 'Deload: lighter and one less set to aid recovery.';
  }

  return { ...base, sets, targetLoadKg: roundToPlate(load), isNew: false, note };
}

/** Fold a completed exercise into its persistent state for next time. */
export function updateExerciseState(
  prev: ExerciseState | undefined,
  perf: PerformedExercise,
  ts: number,
): ExerciseState {
  return {
    exerciseId: perf.exerciseId,
    lastLoadKg: perf.loadKg,
    lastReps: perf.reps,
    lastFeedback: perf.feedback,
    estimated1RM: Math.max(best1RM(perf), prev?.estimated1RM ?? 0),
    lastPerformedTs: ts,
    sessionsLogged: (prev?.sessionsLogged ?? 0) + 1,
  };
}
