import { describe, expect, it } from 'vitest';
import { isSameDay, isToday, startOfDay } from './date';

describe('date helpers', () => {
  const noon = new Date('2026-06-15T12:00:00').getTime();
  const evening = new Date('2026-06-15T23:30:00').getTime();
  const nextMorning = new Date('2026-06-16T00:30:00').getTime();

  it('startOfDay returns local midnight', () => {
    expect(startOfDay(noon)).toBe(new Date('2026-06-15T00:00:00').getTime());
  });

  it('same day across morning/evening', () => {
    expect(isSameDay(noon, evening)).toBe(true);
  });

  it('different day across midnight', () => {
    expect(isSameDay(evening, nextMorning)).toBe(false);
  });

  it('isToday compares against provided now', () => {
    expect(isToday(noon, evening)).toBe(true);
    expect(isToday(noon, nextMorning)).toBe(false);
  });
});
