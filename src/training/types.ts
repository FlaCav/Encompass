// Training-module domain types. See docs/TRAINING.md for the design rationale.

export type Modality = 'machine' | 'free_weight' | 'cable' | 'bodyweight' | 'video_follow';

export type Pattern =
  | 'horizontal_push'
  | 'vertical_push'
  | 'horizontal_pull'
  | 'vertical_pull'
  | 'squat'
  | 'hinge'
  | 'lunge'
  | 'carry'
  | 'core'
  | 'isolation';

export type Muscle =
  | 'chest'
  | 'back'
  | 'lats'
  | 'shoulders'
  | 'rear_delts'
  | 'biceps'
  | 'triceps'
  | 'forearms'
  | 'quads'
  | 'hamstrings'
  | 'glutes'
  | 'calves'
  | 'abs'
  | 'obliques';

export type Feedback = 'too_heavy' | 'just_right' | 'too_easy';

export interface Exercise {
  id: string;
  name: string;
  primaryMuscles: Muscle[];
  secondaryMuscles: Muscle[];
  pattern: Pattern;
  equipment: string[]; // [] = bodyweight
  modality: Modality;
  difficulty: 1 | 2 | 3;
  defaultSets: number;
  defaultRepRange: [number, number];
  /** Curated "how to" video. Leave undefined to fall back to a YouTube search link. */
  formVideoUrl?: string;
  /** Same target, no equipment — used to degrade a gym exercise to a home version. */
  homeAlternativeId?: string;
  /** Optional conservative starting load for a brand-new weighted exercise. */
  startingLoadKg?: number;
  /** True for bodyweight/video exercises where load isn't tracked. */
  bodyweight?: boolean;
}

/** PERSISTENT, bounded: one record per exercise the user has performed. */
export interface ExerciseState {
  exerciseId: string;
  lastLoadKg: number;
  lastReps: number[]; // reps achieved per set, last session
  lastFeedback: Feedback;
  estimated1RM: number; // Epley, for trend + load math
  lastPerformedTs: number;
  sessionsLogged: number; // drives variety-rotation timing
}

/** What the runner shows for one exercise: the advised prescription for today. */
export interface Prescription {
  exerciseId: string;
  name: string;
  sets: number;
  repRange: [number, number];
  targetLoadKg: number; // 0 for bodyweight
  bodyweight: boolean;
  modality: Modality;
  isNew: boolean;
  note?: string;
  formVideoUrl?: string;
}

/** One completed exercise, as logged by the user during the session. */
export interface PerformedExercise {
  exerciseId: string;
  reps: number[]; // actual reps per set
  loadKg: number;
  feedback: Feedback;
}

export type TrainingContext = 'gym' | 'home' | 'hybrid';

export interface GeneratedSession {
  label: string;
  context: TrainingContext;
  focusMuscles: Muscle[];
  prescriptions: Prescription[];
}
