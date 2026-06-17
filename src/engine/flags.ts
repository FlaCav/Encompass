import type { FlagName } from './types';

/**
 * Flags are SIGNALS from the engine to the UI — they explain *why* the plan looks
 * the way it does and what the UI should surface (banners, softened messaging).
 *
 * Lifecycle: flags are DERIVED, never stored. recompute() returns the full set of
 * currently-applicable flags from scratch on every run. When a triggering
 * condition no longer holds, the flag simply isn't emitted again — there is no
 * "remove flag" step and no stale state to clean up. See IMPLEMENTATION_PLAN.md.
 *
 * This tiny collector just accumulates flags during one recompute pass.
 */
export class FlagSet {
  private flags = new Set<FlagName>();

  add(name: FlagName): void {
    this.flags.add(name);
  }

  toArray(): FlagName[] {
    return [...this.flags];
  }
}

/** Human-readable copy for the UI. Keep terse and non-alarming. */
export const FLAG_COPY: Record<FlagName, { title: string; detail: string }> = {
  diet_break_suggested: {
    title: 'Consider a maintenance break',
    detail:
      'Energy has been low and hunger high for several days. Eating at maintenance for a few days can help you recover and keep going.',
  },
  deload_applied: {
    title: 'Lighter session today',
    detail: 'High soreness detected — today’s workout is a deload to let you recover.',
  },
  cold_start: {
    title: 'Still learning your numbers',
    detail:
      'Not enough logged data yet, so targets use an estimate. They’ll sharpen as you log.',
  },
};
