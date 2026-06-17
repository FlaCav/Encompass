// Variety rotation. See docs/TRAINING.md §8.
// Anchors (compound lifts) stay stable so load can climb. Accessories rotate to a
// same-muscle, same-pattern alternative after enough sessions, carrying the load
// over from the old variation's estimated 1RM so the new one doesn't start at zero.

import { nextPrescription, roundToPlate } from './progression';
import type { Exercise, ExerciseState, Pattern, Prescription, TrainingContext } from './types';

export const ROTATION_THRESHOLD = 6; // sessions on one accessory before suggesting a swap

const COMPOUND: Pattern[] = [
  'horizontal_push', 'vertical_push', 'horizontal_pull', 'vertical_pull',
  'squat', 'hinge', 'lunge', 'carry',
];
const HOME_EQUIPMENT = new Set(['resistance band', 'dumbbells', 'bench']);

/** Accessories (isolation/core) rotate; compound anchors do not. */
export function isAccessory(ex: Exercise): boolean {
  return !COMPOUND.includes(ex.pattern);
}

function allowedInContext(ex: Exercise, context: TrainingContext): boolean {
  if (context === 'gym' || context === 'hybrid') return true;
  return ex.equipment.length === 0 || ex.equipment.every((e) => HOME_EQUIPMENT.has(e));
}

export interface RotationSuggestion {
  fromId: string;
  toId: string;
  fromName: string;
  toName: string;
  sessionsLogged: number;
  carryLoadKg: number;
  reason: string;
}

/** Suggest a fresher alternative for a stale accessory, or null if none is due. */
export function suggestRotation(
  ex: Exercise,
  state: ExerciseState | undefined,
  library: Exercise[],
  states: Map<string, ExerciseState>,
  context: TrainingContext = 'gym',
): RotationSuggestion | null {
  if (!state || !isAccessory(ex)) return null;
  if (state.sessionsLogged < ROTATION_THRESHOLD) return null;

  const alts = library.filter(
    (a) =>
      a.id !== ex.id &&
      a.pattern === ex.pattern &&
      a.primaryMuscles.some((m) => ex.primaryMuscles.includes(m)) &&
      allowedInContext(a, context),
  );
  if (alts.length === 0) return null;

  // Prefer an alternative the user has done least (never > fewest sessions).
  alts.sort((a, b) => (states.get(a.id)?.sessionsLogged ?? -1) - (states.get(b.id)?.sessionsLogged ?? -1));
  const alt = alts[0];

  const carryLoadKg = alt.bodyweight ? 0 : roundToPlate((state.estimated1RM || 0) * 0.7);
  return {
    fromId: ex.id,
    toId: alt.id,
    fromName: ex.name,
    toName: alt.name,
    sessionsLogged: state.sessionsLogged,
    carryLoadKg,
    reason: `You've done ${ex.name} ${state.sessionsLogged} times — try ${alt.name} for a new stimulus.`,
  };
}

/** Build the prescription for an accepted rotation, seeding the carried-over load. */
export function rotatedPrescription(alt: Exercise, carryLoadKg: number, fromName: string): Prescription {
  const base = nextPrescription(alt, undefined);
  if (alt.bodyweight) return { ...base, note: `Swapped from ${fromName} for variety.` };
  return {
    ...base,
    targetLoadKg: carryLoadKg,
    isNew: false,
    note: `Swapped from ${fromName}; weight carried over — adjust to feel.`,
  };
}
