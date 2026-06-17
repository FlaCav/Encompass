// Builds a session from focus muscles + context + library + per-exercise history.
// Deterministic. See docs/TRAINING.md §6.

import { nextPrescription } from './progression';
import type { Exercise, ExerciseState, GeneratedSession, Muscle, TrainingContext } from './types';

const HOME_EQUIPMENT = new Set(['resistance band', 'dumbbells', 'bench']);

function allowedInContext(ex: Exercise, context: TrainingContext): boolean {
  if (context === 'gym' || context === 'hybrid') return true;
  // home: bodyweight, or only home-friendly equipment
  return ex.equipment.length === 0 || ex.equipment.every((e) => HOME_EQUIPMENT.has(e));
}

function pickForMuscle(
  muscle: Muscle,
  count: number,
  library: Exercise[],
  states: Map<string, ExerciseState>,
  context: TrainingContext,
  used: Set<string>,
): Exercise[] {
  const candidates = library
    .filter((ex) => ex.primaryMuscles.includes(muscle) && allowedInContext(ex, context) && !used.has(ex.id))
    .sort((a, b) => {
      // Prefer exercises the user already has history on (continuity for progression),
      // then easier exercises for accessibility.
      const aHas = states.has(a.id) ? 0 : 1;
      const bHas = states.has(b.id) ? 0 : 1;
      return aHas - bHas || a.difficulty - b.difficulty;
    });
  return candidates.slice(0, count);
}

export function buildSession(opts: {
  focus: Muscle[];
  context: TrainingContext;
  library: Exercise[];
  states: Map<string, ExerciseState>;
  deload?: boolean;
}): GeneratedSession {
  const { focus, context, library, states, deload } = opts;
  const perMuscle = focus.length <= 2 ? 2 : 1;
  const used = new Set<string>();
  const exercises: Exercise[] = [];

  for (const muscle of focus) {
    for (const ex of pickForMuscle(muscle, perMuscle, library, states, context, used)) {
      used.add(ex.id);
      exercises.push(ex);
    }
  }

  const prescriptions = exercises.map((ex) => nextPrescription(ex, states.get(ex.id), { deload }));

  return {
    label: deload ? 'Today’s session (deload)' : 'Today’s session',
    context,
    focusMuscles: focus,
    prescriptions,
  };
}
