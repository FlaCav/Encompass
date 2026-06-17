// Single source of truth + the shapes the engine reads and returns.
// Nothing else in the app authors target numbers — they all come from recompute().

export type Sex = 'm' | 'f';
export type Goal = 'lose' | 'maintain' | 'gain';
export type Split = 'full' | 'upper_lower' | 'ppl';

/** The ONLY authored state in the app. Everything else is derived from this. */
export interface Profile {
  // identity / stats
  sex: Sex;
  age: number;
  heightCm: number;
  weightKg: number; // latest known; auto-updated from scale (weight) events
  bodyFatPct?: number;

  // goal
  goal: Goal;
  rateKgPerWeek: number; // e.g. 0.5 cut, 0.25 lean bulk
  proteinGPerKg: number; // target, e.g. 1.8

  // training
  daysPerWeek: number;
  split: Split;
  equipment: string[];
  weakPoints: string[]; // e.g. ['rear_delts','calves'] -> drives volume + video search

  // preferences / constraints
  youtubeChannels: string[]; // trusted creators, used by the Training tab
  dietaryRestrictions: string[];
  injuries: string[];
}

/** Append-only, immutable. The engine reads a recent window; it never mutates history. */
export type BiometricType = 'steps' | 'hr' | 'sleep' | 'weight' | 'active_min';

export type Event =
  | { kind: 'food'; atePct: number; kcal: number; proteinG: number; label?: string; ts: number }
  | { kind: 'biometric'; type: BiometricType; value: number; ts: number }
  | { kind: 'workout'; muscles: string[]; sets: number; ts: number }
  | { kind: 'checkin'; energy: Scale5; hunger: Scale5; soreness: Scale5; ts: number }
  // Optional: lets a user dismiss a flag for a cooldown window (see IMPLEMENTATION_PLAN).
  | { kind: 'ack'; flag: FlagName; ts: number };

export type Scale5 = 1 | 2 | 3 | 4 | 5;

export type FlagName =
  | 'diet_break_suggested'
  | 'deload_applied'
  | 'cold_start'; // not enough data yet; TDEE is using the formula fallback

export interface SessionExercise {
  name: string;
  muscle: string;
  sets: number;
  reps: string; // e.g. '8-12'
}

export interface Session {
  label: string; // e.g. 'Push (deload)'
  intensity: 'normal' | 'deload';
  targetMuscles: string[];
  exercises: SessionExercise[];
}

export interface VideoQuery {
  channels: string[];
  muscles: string[];
}

/** Everything the UI shows. Derived fresh on every recompute — never persisted. */
export interface Targets {
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  tdee: number;
  session: Session;
  videoQuery: VideoQuery;
  flags: FlagName[];
}
