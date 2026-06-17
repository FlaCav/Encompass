// Tappable front/back muscle map. Stylized (not anatomically exact) but clear.
// Recommended muscles are pre-highlighted by the balance engine; tap to add/remove
// from today's focus. See docs/TRAINING.md §5.

import type { Muscle } from './types';

interface Ell { cx: number; cy: number; rx: number; ry: number }

// Muscle -> clickable zones, per view. Coords in a 120 x 320 viewBox.
const FRONT: Partial<Record<Muscle, Ell[]>> = {
  shoulders: [{ cx: 36, cy: 72, rx: 11, ry: 9 }, { cx: 84, cy: 72, rx: 11, ry: 9 }],
  chest: [{ cx: 49, cy: 92, rx: 12, ry: 10 }, { cx: 71, cy: 92, rx: 12, ry: 10 }],
  biceps: [{ cx: 27, cy: 104, rx: 8, ry: 14 }, { cx: 93, cy: 104, rx: 8, ry: 14 }],
  abs: [{ cx: 60, cy: 122, rx: 11, ry: 24 }],
  quads: [{ cx: 50, cy: 205, rx: 11, ry: 32 }, { cx: 70, cy: 205, rx: 11, ry: 32 }],
};

const BACK: Partial<Record<Muscle, Ell[]>> = {
  rear_delts: [{ cx: 36, cy: 72, rx: 11, ry: 9 }, { cx: 84, cy: 72, rx: 11, ry: 9 }],
  back: [{ cx: 60, cy: 88, rx: 18, ry: 12 }],
  lats: [{ cx: 46, cy: 112, rx: 9, ry: 16 }, { cx: 74, cy: 112, rx: 9, ry: 16 }],
  triceps: [{ cx: 27, cy: 104, rx: 8, ry: 14 }, { cx: 93, cy: 104, rx: 8, ry: 14 }],
  glutes: [{ cx: 50, cy: 166, rx: 12, ry: 13 }, { cx: 70, cy: 166, rx: 12, ry: 13 }],
  hamstrings: [{ cx: 50, cy: 214, rx: 11, ry: 28 }, { cx: 70, cy: 214, rx: 11, ry: 28 }],
  calves: [{ cx: 50, cy: 272, rx: 9, ry: 20 }, { cx: 70, cy: 272, rx: 9, ry: 20 }],
};

type State = 'selected' | 'recommended' | 'recovering' | 'idle';

function fillFor(s: State): string {
  switch (s) {
    case 'selected': return 'var(--accent)';
    case 'recommended': return 'color-mix(in srgb, var(--accent) 38%, transparent)';
    case 'recovering': return 'color-mix(in srgb, var(--muted) 40%, transparent)';
    default: return 'var(--border)';
  }
}

function Mannequin() {
  // Non-interactive silhouette backdrop.
  return (
    <g fill="var(--surface)" stroke="var(--border)" strokeWidth="1">
      <circle cx="60" cy="22" r="13" />
      <rect x="40" y="40" width="40" height="98" rx="14" />
      <rect x="17" y="58" width="14" height="92" rx="7" />
      <rect x="89" y="58" width="14" height="92" rx="7" />
      <rect x="42" y="150" width="16" height="150" rx="8" />
      <rect x="62" y="150" width="16" height="150" rx="8" />
    </g>
  );
}

function Figure({
  title,
  zones,
  selected,
  recommended,
  recovering,
  onToggle,
}: {
  title: string;
  zones: Partial<Record<Muscle, Ell[]>>;
  selected: Set<Muscle>;
  recommended: Set<Muscle>;
  recovering: Set<Muscle>;
  onToggle: (m: Muscle) => void;
}) {
  return (
    <figure style={{ margin: 0, textAlign: 'center' }}>
      <svg viewBox="0 0 120 320" width="150" height="auto" role="group" aria-label={`${title} muscle map`}>
        <Mannequin />
        {(Object.entries(zones) as [Muscle, Ell[]][]).map(([muscle, ells]) => {
          const state: State = selected.has(muscle)
            ? 'selected'
            : recommended.has(muscle)
              ? 'recommended'
              : recovering.has(muscle)
                ? 'recovering'
                : 'idle';
          return (
            <g
              key={muscle}
              role="button"
              tabIndex={0}
              aria-pressed={selected.has(muscle)}
              aria-label={`${muscle.replace('_', ' ')} (${state})`}
              style={{ cursor: 'pointer' }}
              onClick={() => onToggle(muscle)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onToggle(muscle); }
              }}
            >
              {ells.map((el, i) => (
                <ellipse
                  key={i}
                  cx={el.cx}
                  cy={el.cy}
                  rx={el.rx}
                  ry={el.ry}
                  fill={fillFor(state)}
                  stroke={state === 'selected' ? 'var(--accent)' : 'var(--border)'}
                  strokeWidth={state === 'selected' ? 1.5 : 0.75}
                />
              ))}
            </g>
          );
        })}
      </svg>
      <figcaption className="muted" style={{ fontSize: 12 }}>{title}</figcaption>
    </figure>
  );
}

export function BodyMap({
  selected,
  recommended,
  recovering,
  onToggle,
}: {
  selected: Muscle[];
  recommended: Muscle[];
  recovering: Muscle[];
  onToggle: (m: Muscle) => void;
}) {
  const sel = new Set(selected);
  const rec = new Set(recommended);
  const recov = new Set(recovering);
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'center', gap: 12 }}>
        <Figure title="Front" zones={FRONT} selected={sel} recommended={rec} recovering={recov} onToggle={onToggle} />
        <Figure title="Back" zones={BACK} selected={sel} recommended={rec} recovering={recov} onToggle={onToggle} />
      </div>
      <div className="muted" style={{ fontSize: 12, marginTop: 8, textAlign: 'center' }}>
        <span style={{ color: 'var(--accent)' }}>■</span> selected ·{' '}
        <span style={{ opacity: 0.6 }}>■</span> recommended ·{' '}
        <span style={{ opacity: 0.4 }}>■</span> recovering
      </div>
    </div>
  );
}
