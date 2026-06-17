// Domain repository over IndexedDB. The rest of the app talks to this, never to db.ts.

import type { Event, Profile } from '../engine/types';
import type { Exercise, ExerciseState } from '../training/types';
import { EXERCISE_LIBRARY } from '../training/exerciseLibrary';
import { STORES, idbDelete, idbGet, idbGetAll, idbPut, requestPersistentStorage } from './db';

const PROFILE_KEY = 'current';
const SEEDED_KEY = 'librarySeeded';

/** An event as stored: the events store has an autoIncrement `id` keyPath. */
export type StoredEvent = Event & { id: number };

// ---- Profile (single source of truth) ----
export const getProfile = () => idbGet<Profile | undefined>(STORES.profile, PROFILE_KEY);
export const saveProfile = (p: Profile) => idbPut(STORES.profile, p, PROFILE_KEY);

// ---- Event log (append-only by default; edit/delete supported for user entries) ----
export const appendEvent = (e: Event) => idbPut(STORES.events, e); // id auto-assigned
export const putEvent = (e: StoredEvent) => idbPut(STORES.events, e); // overwrite by id
export const deleteEvent = (id: number) => idbDelete(STORES.events, id);

export async function getEventsSince(sinceTs: number): Promise<StoredEvent[]> {
  const all = await idbGetAll<StoredEvent>(STORES.events);
  return all.filter((e) => e.ts >= sinceTs).sort((a, b) => a.ts - b.ts);
}
export const getAllEvents = () => idbGetAll<StoredEvent>(STORES.events);

// ---- Exercise state (persistent, bounded progression memory) ----
export const getExerciseState = (id: string) => idbGet<ExerciseState | undefined>(STORES.exerciseState, id);
export const getAllExerciseStates = () => idbGetAll<ExerciseState>(STORES.exerciseState);
export const upsertExerciseState = (s: ExerciseState) => idbPut(STORES.exerciseState, s);

// ---- Per-exercise saved video URL (user's own pick) ----
export const getVideo = (exerciseId: string) => idbGet<string | undefined>(STORES.videos, exerciseId);
export const setVideo = (exerciseId: string, url: string) => idbPut(STORES.videos, url, exerciseId);

// ---- Misc key/value config (sync tokens, last-sync timestamps) ----
export const getMeta = <T>(key: string) => idbGet<T | undefined>(STORES.meta, key);
export const setMeta = (key: string, value: unknown) => idbPut(STORES.meta, value, key);

// ---- Exercise library (seeded once from static data) ----
export async function ensureLibrarySeeded(): Promise<void> {
  const seeded = await idbGet<boolean>(STORES.meta, SEEDED_KEY);
  if (seeded) return;
  await Promise.all(EXERCISE_LIBRARY.map((e) => idbPut(STORES.library, e)));
  await idbPut(STORES.meta, true, SEEDED_KEY);
}
export const getLibrary = () => idbGetAll<Exercise>(STORES.library);

/** Call once at app start: seed library + request durable storage. */
export async function initStorage(): Promise<void> {
  await requestPersistentStorage();
  await ensureLibrarySeeded();
}

// ---- Backup / portability ----
export interface ExportBundle {
  version: 1;
  exportedAt: number;
  profile?: Profile;
  events: StoredEvent[];
  exerciseState: ExerciseState[];
}

export async function exportAll(): Promise<ExportBundle> {
  const [profile, events, exerciseState] = await Promise.all([
    getProfile(),
    getAllEvents(),
    getAllExerciseStates(),
  ]);
  return { version: 1, exportedAt: Date.now(), profile, events, exerciseState };
}

export async function importAll(bundle: ExportBundle): Promise<void> {
  if (bundle.profile) await saveProfile(bundle.profile);
  await Promise.all(bundle.events.map((e) => idbPut(STORES.events, e)));
  await Promise.all(bundle.exerciseState.map((s) => upsertExerciseState(s)));
}
