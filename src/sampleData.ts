import type { Event, Profile } from './engine/types';

/** Demo profile so the scaffold renders something real. Replace with stored state. */
export const sampleProfile: Profile = {
  sex: 'm',
  age: 30,
  heightCm: 178,
  weightKg: 82,
  goal: 'lose',
  rateKgPerWeek: 0.5,
  proteinGPerKg: 1.8,
  daysPerWeek: 4,
  split: 'upper_lower',
  equipment: ['barbell', 'dumbbells', 'cables'],
  weakPoints: ['rear_delts', 'calves'],
  youtubeChannels: ['Jeff Nippard', 'Caroline Girvan'],
  dietaryRestrictions: [],
  injuries: [],
};

/** A couple weeks of demo events: weight trend, food logs, and recent check-ins. */
export function sampleEvents(now = Date.now()): Event[] {
  const DAY = 24 * 60 * 60 * 1000;
  const ev: Event[] = [];
  for (let i = 13; i >= 0; i--) {
    const ts = now - i * DAY;
    ev.push({ kind: 'biometric', type: 'weight', value: 82 - (13 - i) * 0.07, ts });
    ev.push({ kind: 'food', atePct: 100, kcal: 2100 + (i % 4) * 60, proteinG: 150, ts });
    ev.push({ kind: 'biometric', type: 'steps', value: 7000 + (i % 3) * 900, ts });
  }
  // Three recent low-energy, high-hunger check-ins -> should trigger diet_break_suggested.
  ev.push({ kind: 'checkin', energy: 2, hunger: 4, soreness: 2, ts: now - 2 * DAY });
  ev.push({ kind: 'checkin', energy: 2, hunger: 5, soreness: 3, ts: now - 1 * DAY });
  ev.push({ kind: 'checkin', energy: 1, hunger: 4, soreness: 2, ts: now });
  return ev;
}
