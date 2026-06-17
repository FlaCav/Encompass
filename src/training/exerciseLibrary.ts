// Static seed exercise library. Loaded into IndexedDB on first run.
//
// NOTE: formVideoUrl is intentionally left undefined for now. The SessionRunner
// falls back to a YouTube *search* link (always valid, never hallucinated). Replace
// these with curated, manually-verified video URLs over time — do NOT let an AI
// invent specific YouTube links (see docs/TRAINING.md §3).

import type { Exercise } from './types';

export const EXERCISE_LIBRARY: Exercise[] = [
  // ---- Chest ----
  {
    id: 'machine_chest_press', name: 'Machine Chest Press', primaryMuscles: ['chest'],
    secondaryMuscles: ['triceps', 'shoulders'], pattern: 'horizontal_push', equipment: ['chest press machine'],
    modality: 'machine', difficulty: 1, defaultSets: 3, defaultRepRange: [8, 12], startingLoadKg: 20,
    homeAlternativeId: 'pushup',
  },
  {
    id: 'db_bench_press', name: 'Dumbbell Bench Press', primaryMuscles: ['chest'],
    secondaryMuscles: ['triceps', 'shoulders'], pattern: 'horizontal_push', equipment: ['dumbbells', 'bench'],
    modality: 'free_weight', difficulty: 2, defaultSets: 3, defaultRepRange: [8, 12], startingLoadKg: 12.5,
    homeAlternativeId: 'pushup',
  },
  {
    id: 'pushup', name: 'Push-up', primaryMuscles: ['chest'], secondaryMuscles: ['triceps', 'shoulders'],
    pattern: 'horizontal_push', equipment: [], modality: 'bodyweight', difficulty: 1, defaultSets: 3,
    defaultRepRange: [8, 20], bodyweight: true,
  },

  // ---- Back / Lats ----
  {
    id: 'lat_pulldown', name: 'Lat Pulldown', primaryMuscles: ['lats'], secondaryMuscles: ['biceps', 'back'],
    pattern: 'vertical_pull', equipment: ['lat pulldown machine'], modality: 'machine', difficulty: 1,
    defaultSets: 3, defaultRepRange: [8, 12], startingLoadKg: 25, homeAlternativeId: 'band_pulldown',
  },
  {
    id: 'seated_row', name: 'Seated Cable Row', primaryMuscles: ['back'], secondaryMuscles: ['lats', 'biceps'],
    pattern: 'horizontal_pull', equipment: ['cable row machine'], modality: 'cable', difficulty: 1,
    defaultSets: 3, defaultRepRange: [8, 12], startingLoadKg: 25, homeAlternativeId: 'band_row',
  },
  {
    id: 'db_row', name: 'One-Arm Dumbbell Row', primaryMuscles: ['back'], secondaryMuscles: ['lats', 'biceps'],
    pattern: 'horizontal_pull', equipment: ['dumbbells', 'bench'], modality: 'free_weight', difficulty: 2,
    defaultSets: 3, defaultRepRange: [8, 12], startingLoadKg: 12.5, homeAlternativeId: 'band_row',
  },
  {
    id: 'band_row', name: 'Resistance Band Row', primaryMuscles: ['back'], secondaryMuscles: ['lats', 'biceps'],
    pattern: 'horizontal_pull', equipment: ['resistance band'], modality: 'free_weight', difficulty: 1,
    defaultSets: 3, defaultRepRange: [12, 20], startingLoadKg: 0, bodyweight: true,
  },
  {
    id: 'band_pulldown', name: 'Band Lat Pulldown', primaryMuscles: ['lats'], secondaryMuscles: ['biceps'],
    pattern: 'vertical_pull', equipment: ['resistance band'], modality: 'free_weight', difficulty: 1,
    defaultSets: 3, defaultRepRange: [12, 20], startingLoadKg: 0, bodyweight: true,
  },

  // ---- Shoulders / Rear delts ----
  {
    id: 'db_shoulder_press', name: 'Dumbbell Shoulder Press', primaryMuscles: ['shoulders'],
    secondaryMuscles: ['triceps'], pattern: 'vertical_push', equipment: ['dumbbells'], modality: 'free_weight',
    difficulty: 2, defaultSets: 3, defaultRepRange: [8, 12], startingLoadKg: 7.5, homeAlternativeId: 'pike_pushup',
  },
  {
    id: 'pike_pushup', name: 'Pike Push-up', primaryMuscles: ['shoulders'], secondaryMuscles: ['triceps'],
    pattern: 'vertical_push', equipment: [], modality: 'bodyweight', difficulty: 2, defaultSets: 3,
    defaultRepRange: [6, 15], bodyweight: true,
  },
  {
    id: 'reverse_pec_deck', name: 'Reverse Pec Deck', primaryMuscles: ['rear_delts'], secondaryMuscles: ['back'],
    pattern: 'isolation', equipment: ['pec deck machine'], modality: 'machine', difficulty: 1, defaultSets: 3,
    defaultRepRange: [12, 15], startingLoadKg: 15, homeAlternativeId: 'band_face_pull',
  },
  {
    id: 'band_face_pull', name: 'Band Face Pull', primaryMuscles: ['rear_delts'], secondaryMuscles: ['back'],
    pattern: 'isolation', equipment: ['resistance band'], modality: 'free_weight', difficulty: 1, defaultSets: 3,
    defaultRepRange: [12, 20], startingLoadKg: 0, bodyweight: true,
  },

  // ---- Biceps ----
  {
    id: 'db_curl', name: 'Dumbbell Curl', primaryMuscles: ['biceps'], secondaryMuscles: ['forearms'],
    pattern: 'isolation', equipment: ['dumbbells'], modality: 'free_weight', difficulty: 1, defaultSets: 3,
    defaultRepRange: [8, 12], startingLoadKg: 7.5, homeAlternativeId: 'band_curl',
  },
  {
    id: 'incline_db_curl', name: 'Incline Dumbbell Curl', primaryMuscles: ['biceps'], secondaryMuscles: ['forearms'],
    pattern: 'isolation', equipment: ['dumbbells', 'bench'], modality: 'free_weight', difficulty: 2, defaultSets: 3,
    defaultRepRange: [8, 12], startingLoadKg: 6, homeAlternativeId: 'band_curl',
  },
  {
    id: 'band_curl', name: 'Band Curl', primaryMuscles: ['biceps'], secondaryMuscles: ['forearms'],
    pattern: 'isolation', equipment: ['resistance band'], modality: 'free_weight', difficulty: 1, defaultSets: 3,
    defaultRepRange: [12, 20], startingLoadKg: 0, bodyweight: true,
  },

  // ---- Triceps ----
  {
    id: 'cable_pushdown', name: 'Cable Triceps Pushdown', primaryMuscles: ['triceps'], secondaryMuscles: [],
    pattern: 'isolation', equipment: ['cable machine'], modality: 'cable', difficulty: 1, defaultSets: 3,
    defaultRepRange: [10, 15], startingLoadKg: 15, homeAlternativeId: 'bench_dip',
  },
  {
    id: 'bench_dip', name: 'Bench Dip', primaryMuscles: ['triceps'], secondaryMuscles: ['chest'],
    pattern: 'isolation', equipment: [], modality: 'bodyweight', difficulty: 1, defaultSets: 3,
    defaultRepRange: [8, 20], bodyweight: true,
  },

  // ---- Quads / Glutes / Hamstrings ----
  {
    id: 'leg_press', name: 'Leg Press', primaryMuscles: ['quads'], secondaryMuscles: ['glutes', 'hamstrings'],
    pattern: 'squat', equipment: ['leg press machine'], modality: 'machine', difficulty: 1, defaultSets: 3,
    defaultRepRange: [8, 12], startingLoadKg: 40, homeAlternativeId: 'bodyweight_squat',
  },
  {
    id: 'goblet_squat', name: 'Goblet Squat', primaryMuscles: ['quads'], secondaryMuscles: ['glutes'],
    pattern: 'squat', equipment: ['dumbbells'], modality: 'free_weight', difficulty: 2, defaultSets: 3,
    defaultRepRange: [8, 12], startingLoadKg: 12.5, homeAlternativeId: 'bodyweight_squat',
  },
  {
    id: 'bodyweight_squat', name: 'Bodyweight Squat', primaryMuscles: ['quads'], secondaryMuscles: ['glutes'],
    pattern: 'squat', equipment: [], modality: 'bodyweight', difficulty: 1, defaultSets: 3,
    defaultRepRange: [12, 25], bodyweight: true,
  },
  {
    id: 'leg_curl', name: 'Seated Leg Curl', primaryMuscles: ['hamstrings'], secondaryMuscles: [],
    pattern: 'hinge', equipment: ['leg curl machine'], modality: 'machine', difficulty: 1, defaultSets: 3,
    defaultRepRange: [10, 15], startingLoadKg: 20, homeAlternativeId: 'glute_bridge',
  },
  {
    id: 'glute_bridge', name: 'Glute Bridge', primaryMuscles: ['glutes'], secondaryMuscles: ['hamstrings'],
    pattern: 'hinge', equipment: [], modality: 'bodyweight', difficulty: 1, defaultSets: 3,
    defaultRepRange: [12, 20], bodyweight: true,
  },
  {
    id: 'calf_raise', name: 'Standing Calf Raise', primaryMuscles: ['calves'], secondaryMuscles: [],
    pattern: 'isolation', equipment: ['calf raise machine'], modality: 'machine', difficulty: 1, defaultSets: 4,
    defaultRepRange: [10, 15], startingLoadKg: 20, homeAlternativeId: 'bodyweight_calf_raise',
  },
  {
    id: 'bodyweight_calf_raise', name: 'Bodyweight Calf Raise', primaryMuscles: ['calves'], secondaryMuscles: [],
    pattern: 'isolation', equipment: [], modality: 'bodyweight', difficulty: 1, defaultSets: 4,
    defaultRepRange: [15, 30], bodyweight: true,
  },

  // ---- Core ----
  {
    id: 'reverse_crunch', name: 'Reverse Crunch', primaryMuscles: ['abs'], secondaryMuscles: ['obliques'],
    pattern: 'core', equipment: [], modality: 'bodyweight', difficulty: 1, defaultSets: 3,
    defaultRepRange: [10, 20], bodyweight: true,
  },
  {
    id: 'plank', name: 'Plank (seconds)', primaryMuscles: ['abs'], secondaryMuscles: ['obliques'],
    pattern: 'core', equipment: [], modality: 'bodyweight', difficulty: 1, defaultSets: 3,
    defaultRepRange: [30, 60], bodyweight: true,
  },
  {
    id: 'abs_video', name: 'Follow-along Abs Routine', primaryMuscles: ['abs'], secondaryMuscles: ['obliques'],
    pattern: 'core', equipment: [], modality: 'video_follow', difficulty: 1, defaultSets: 1,
    defaultRepRange: [1, 1], bodyweight: true,
  },
];

/** Quick lookup by id. */
export const EXERCISE_BY_ID: Record<string, Exercise> = Object.fromEntries(
  EXERCISE_LIBRARY.map((e) => [e.id, e]),
);
