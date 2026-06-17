import { describe, expect, it } from 'vitest';
import { isAccessory, rotatedPrescription, ROTATION_THRESHOLD, suggestRotation } from './rotation';
import type { Exercise, ExerciseState } from './types';

const dbCurl: Exercise = {
  id: 'db_curl', name: 'Dumbbell Curl', primaryMuscles: ['biceps'], secondaryMuscles: ['forearms'],
  pattern: 'isolation', equipment: ['dumbbells'], modality: 'free_weight', difficulty: 1,
  defaultSets: 3, defaultRepRange: [8, 12], startingLoadKg: 7.5,
};
const inclineCurl: Exercise = {
  id: 'incline_db_curl', name: 'Incline Dumbbell Curl', primaryMuscles: ['biceps'], secondaryMuscles: ['forearms'],
  pattern: 'isolation', equipment: ['dumbbells', 'bench'], modality: 'free_weight', difficulty: 2,
  defaultSets: 3, defaultRepRange: [8, 12], startingLoadKg: 6,
};
const squat: Exercise = {
  id: 'back_squat', name: 'Back Squat', primaryMuscles: ['quads'], secondaryMuscles: ['glutes'],
  pattern: 'squat', equipment: ['barbell'], modality: 'free_weight', difficulty: 3,
  defaultSets: 3, defaultRepRange: [5, 8], startingLoadKg: 40,
};

const library = [dbCurl, inclineCurl, squat];

function state(p: Partial<ExerciseState>): ExerciseState {
  return { exerciseId: 'db_curl', lastLoadKg: 12.5, lastReps: [10], lastFeedback: 'just_right',
    estimated1RM: 16, lastPerformedTs: 0, sessionsLogged: ROTATION_THRESHOLD, ...p };
}

describe('rotation', () => {
  it('classifies isolation as accessory and compound as anchor', () => {
    expect(isAccessory(dbCurl)).toBe(true);
    expect(isAccessory(squat)).toBe(false);
  });

  it('does not suggest before the threshold', () => {
    const s = suggestRotation(dbCurl, state({ sessionsLogged: ROTATION_THRESHOLD - 1 }), library, new Map());
    expect(s).toBeNull();
  });

  it('suggests a same-muscle alternative once stale', () => {
    const s = suggestRotation(dbCurl, state({}), library, new Map());
    expect(s?.toId).toBe('incline_db_curl');
    expect(s?.carryLoadKg).toBeGreaterThan(0); // carried from e1RM
  });

  it('never rotates an anchor', () => {
    const s = suggestRotation(squat, state({ exerciseId: 'back_squat', sessionsLogged: 20 }), library, new Map());
    expect(s).toBeNull();
  });

  it('rotatedPrescription carries the load and notes the swap', () => {
    const p = rotatedPrescription(inclineCurl, 12.5, 'Dumbbell Curl');
    expect(p.targetLoadKg).toBe(12.5);
    expect(p.note).toMatch(/Swapped from Dumbbell Curl/);
  });
});
