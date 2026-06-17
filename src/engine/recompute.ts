import type { Event, Profile, Session, Targets } from './types';
import { FlagSet } from './flags';

const DAY = 24 * 60 * 60 * 1000;
const KCAL_PER_KG = 7700; // approx energy in 1 kg body mass
const COLD_START_DAYS = 10; // below this much data, fall back to a formula

// ---------- small pure helpers ----------

function lastNDays(events: Event[], n: number, now = Date.now()): Event[] {
  const cutoff = now - n * DAY;
  return events.filter((e) => e.ts >= cutoff);
}

function mean(nums: number[]): number | null {
  if (nums.length === 0) return null;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

/** kg/week from weight (scale) events via simple least-squares slope. */
function weightSlopeKgPerWeek(events: Event[]): number | null {
  const pts = events
    .filter((e): e is Extract<Event, { kind: 'biometric' }> => e.kind === 'biometric' && e.type === 'weight')
    .map((e) => ({ x: e.ts / DAY, y: e.value }));
  if (pts.length < 4) return null; // need a few points to trust a trend
  const n = pts.length;
  const sx = pts.reduce((a, p) => a + p.x, 0);
  const sy = pts.reduce((a, p) => a + p.y, 0);
  const sxx = pts.reduce((a, p) => a + p.x * p.x, 0);
  const sxy = pts.reduce((a, p) => a + p.x * p.y, 0);
  const denom = n * sxx - sx * sx;
  if (denom === 0) return null;
  const slopePerDay = (n * sxy - sx * sy) / denom;
  return slopePerDay * 7;
}

/** Cold-start estimate, only used until we have enough logged data. */
function mifflinStJeor(p: Profile): number {
  const base = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age + (p.sex === 'm' ? 5 : -161);
  return base * 1.45; // moderate activity multiplier; replaced by measured TDEE asap
}

/**
 * Adaptive TDEE: if we know average intake AND the resulting weight trend, then
 *   TDEE = intake - (weight change in energy terms).
 * This MEASURES expenditure instead of guessing it. Falls back to the formula
 * only during cold start.
 */
function estimateTDEE(p: Profile, recent: Event[]): { tdee: number; coldStart: boolean } {
  const avgIntake = mean(
    recent.filter((e): e is Extract<Event, { kind: 'food' }> => e.kind === 'food').map((e) => e.kcal),
  );
  const slope = weightSlopeKgPerWeek(recent);
  const foodDays = new Set(
    recent.filter((e) => e.kind === 'food').map((e) => Math.floor(e.ts / DAY)),
  ).size;

  if (avgIntake !== null && slope !== null && foodDays >= COLD_START_DAYS) {
    const dailyBalance = (slope / 7) * KCAL_PER_KG; // +surplus / -deficit per day
    return { tdee: Math.round(avgIntake - dailyBalance), coldStart: false };
  }
  return { tdee: Math.round(mifflinStJeor(p)), coldStart: true };
}

function latestCheckin(recent: Event[]): Extract<Event, { kind: 'checkin' }> | null {
  const checkins = recent.filter(
    (e): e is Extract<Event, { kind: 'checkin' }> => e.kind === 'checkin',
  );
  return checkins.length ? checkins[checkins.length - 1] : null;
}

function sustainedLowEnergy(recent: Event[]): boolean {
  const last3 = recent
    .filter((e): e is Extract<Event, { kind: 'checkin' }> => e.kind === 'checkin')
    .slice(-3);
  return last3.length === 3 && last3.every((c) => c.energy <= 2);
}

function buildSession(p: Profile, deload: boolean): Session {
  // Placeholder rule-based builder. Phase 2 expands this (split x weak points x
  // equipment). Weak points get an extra accessory so volume tilts toward them.
  const target = p.weakPoints.length ? p.weakPoints : ['full_body'];
  const exercises = target.map((m) => ({
    name: `${m} accessory`,
    muscle: m,
    sets: deload ? 2 : 4,
    reps: deload ? '12-15' : '8-12',
  }));
  return {
    label: deload ? 'Session (deload)' : 'Session',
    intensity: deload ? 'deload' : 'normal',
    targetMuscles: target,
    exercises,
  };
}

function macrosFrom(kcal: number, proteinG: number): { carbsG: number; fatG: number } {
  const proteinKcal = proteinG * 4;
  const remaining = Math.max(kcal - proteinKcal, 0);
  const fatKcal = remaining * 0.35; // ~35% of remaining to fat, rest to carbs
  const carbKcal = remaining - fatKcal;
  return { carbsG: Math.round(carbKcal / 4), fatG: Math.round(fatKcal / 9) };
}

// ---------- THE PURE ENGINE ----------

/**
 * recompute: Profile + recent events -> today's Targets.
 * Pure and deterministic. No AI, no I/O, no stored state. Same inputs => same plan.
 */
export function recompute(profile: Profile, events: Event[], now = Date.now()): Targets {
  const recent = lastNDays(events, 14, now);
  const flags = new FlagSet();

  // 1. Adaptive energy expenditure (measured, not guessed).
  const { tdee, coldStart } = estimateTDEE(profile, recent);
  if (coldStart) flags.add('cold_start');

  // 2. Calorie + macro targets from the goal.
  const direction = profile.goal === 'lose' ? 1 : profile.goal === 'gain' ? -1 : 0;
  const dailyDelta = (direction * profile.rateKgPerWeek * KCAL_PER_KG) / 7;
  let kcal = Math.round(tdee - dailyDelta);
  const proteinG = Math.round(profile.weightKg * profile.proteinGPerKg);

  // 3. Wellbeing feedback loop — the part incumbents skip.
  const checkin = latestCheckin(recent);
  if (checkin && checkin.hunger >= 4 && sustainedLowEnergy(recent)) {
    kcal += 150; // ease the deficit when sustained low energy + high hunger
    flags.add('diet_break_suggested');
  }

  // 4. Today's session — deload if soreness is high.
  const deload = !!checkin && checkin.soreness >= 4;
  if (deload) flags.add('deload_applied');
  const session = buildSession(profile, deload);

  // 5. Video query for the Training tab (channel-filtered YouTube).
  const videoQuery = { channels: profile.youtubeChannels, muscles: session.targetMuscles };

  const { carbsG, fatG } = macrosFrom(kcal, proteinG);
  return { kcal, proteinG, carbsG, fatG, tdee, session, videoQuery, flags: flags.toArray() };
}
