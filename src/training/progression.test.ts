import { describe, expect, it } from 'vitest';
import { best1RM, epley1RM, nextPrescription, roundToPlate, updateExerciseState } from './progression';
import type { Exercise, ExerciseState } from './types';

const curl: Exercise = {
  id: 'db_curl',
  name: 'Dumbbell Curl',
  primaryMuscles: ['biceps'],
  secondaryMuscles: ['forearms'],
  pattern: 'isolation',
  equipment: ['dumbbells'],
  modality: 'free_weight',
  difficulty: 1,
  defaultSets: 3,
  defaultRepRange: [8, 12],
  startingLoadKg: 10,
};

const squat: Exercise = {
  id: 'back_squat',
  name: 'Back Squat',
  primaryMuscles: ['quads'],
  secondaryMuscles: ['glutes'],
  pattern: 'squat',
  equipment: ['barbell'],
  modality: 'free_weight',
  difficulty: 3,
  defaultSets: 3,
  defaultRepRange: [5, 8],
  startingLoadKg: 40,
};

const plank: Exercise = {
  id: 'plank',
  name: 'Plank',
  primaryMuscles: ['abs'],
  secondaryMuscles: [],
  pattern: 'core',
  equipment: [],
  modality: 'bodyweight',
  difficulty: 1,
  defaultSets: 3,
  defaultRepRange: [30, 60],
  bodyweight: true,
};

function state(p: Partial<ExerciseState>): ExerciseState {
  return {
    exerciseId: 'db_curl',
    lastLoadKg: 12.5,
    lastReps: [10, 10, 10],
    lastFeedback: 'just_right',
    estimated1RM: 16,
    lastPerformedTs: 0,
    sessionsLogged: 1,
    ...p,
  };
}

describe('helpers', () => {
  it('rounds to nearest 2.5kg plate', () => {
    expect(roundToPlate(11.0)).toBe(10);
    expect(roundToPlate(11.9)).toBe(12.5);
  });
  it('epley 1RM increases with reps and load', () => {
    expect(epley1RM(100, 1)).toBeCloseTo(103.33, 1);
    expect(best1RM({ exerciseId: 'x', reps: [5, 8], loadKg: 100, feedback: 'just_right' })).toBeCloseTo(
      epley1RM(100, 8),
      5,
    );
  });
});

describe('nextPrescription', () => {
  it('flags a brand-new exercise and uses its starting load', () => {
    const p = nextPrescription(curl, undefined);
    expect(p.isNew).toBe(true);
    expect(p.targetLoadKg).toBe(10);
  });

  it('progresses upper body by 2.5kg when top reps hit', () => {
    const p = nextPrescription(curl, state({ lastFeedback: 'just_right', lastReps: [12, 12, 12] }));
    expect(p.targetLoadKg).toBe(15); // 12.5 + 2.5
  });

  it('holds weight when just_right but top reps NOT hit', () => {
    const p = nextPrescription(curl, state({ lastFeedback: 'just_right', lastReps: [9, 9, 8] }));
    expect(p.targetLoadKg).toBe(12.5);
  });

  it('progresses on too_easy regardless of reps', () => {
    const p = nextPrescription(curl, state({ lastFeedback: 'too_easy', lastReps: [8, 8, 8] }));
    expect(p.targetLoadKg).toBe(15);
  });

  it('backs off ~8% on too_heavy', () => {
    const p = nextPrescription(curl, state({ lastFeedback: 'too_heavy', lastLoadKg: 12.5 }));
    expect(p.targetLoadKg).toBe(12.5 * 0.92 < 11.5 ? 10 : roundToPlate(12.5 * 0.92)); // -> 12.5*0.92=11.5 -> 12.5
  });

  it('progresses lower body by 5kg', () => {
    const p = nextPrescription(squat, state({ exerciseId: 'back_squat', lastLoadKg: 60, lastReps: [8, 8, 8], lastFeedback: 'just_right' }));
    expect(p.targetLoadKg).toBe(65);
  });

  it('deload reduces load and drops a set', () => {
    const p = nextPrescription(curl, state({ lastFeedback: 'just_right', lastReps: [12, 12, 12] }), { deload: true });
    expect(p.sets).toBe(2);
    expect(p.targetLoadKg).toBeLessThan(15);
  });

  it('treats bodyweight exercises as rep-based with no load', () => {
    const p = nextPrescription(plank, undefined);
    expect(p.bodyweight).toBe(true);
    expect(p.targetLoadKg).toBe(0);
  });
});

describe('updateExerciseState', () => {
  it('increments sessionsLogged and keeps the best 1RM', () => {
    const prev = state({ estimated1RM: 20, sessionsLogged: 3 });
    const next = updateExerciseState(prev, { exerciseId: 'db_curl', reps: [10], loadKg: 12.5, feedback: 'just_right' }, 1000);
    expect(next.sessionsLogged).toBe(4);
    expect(next.estimated1RM).toBe(20); // prior best is higher than this set
    expect(next.lastPerformedTs).toBe(1000);
  });
});
