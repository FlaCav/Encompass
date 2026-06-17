import { useState } from 'react';
import { rotatedPrescription, type RotationSuggestion } from './rotation';
import type { Exercise, GeneratedSession, Prescription } from './types';

/** Shows the planned session with optional variety swaps before starting. */
export function SessionPreview({
  initialSession,
  suggestions,
  library,
  onStart,
  onCancel,
}: {
  initialSession: GeneratedSession;
  suggestions: Record<string, RotationSuggestion>;
  library: Exercise[];
  onStart: (session: GeneratedSession) => void;
  onCancel: () => void;
}) {
  const [prescriptions, setPrescriptions] = useState<Prescription[]>(initialSession.prescriptions);
  // Which exerciseIds still have an open (not yet acted-on) suggestion.
  const [open, setOpen] = useState<Set<string>>(new Set(Object.keys(suggestions)));

  function dismiss(fromId: string) {
    setOpen((prev) => {
      const n = new Set(prev);
      n.delete(fromId);
      return n;
    });
  }

  function accept(s: RotationSuggestion) {
    const alt = library.find((e) => e.id === s.toId);
    if (!alt) return dismiss(s.fromId);
    setPrescriptions((prev) =>
      prev.map((p) => (p.exerciseId === s.fromId ? rotatedPrescription(alt, s.carryLoadKg, s.fromName) : p)),
    );
    dismiss(s.fromId);
  }

  return (
    <>
      <div className="card">
        <h2>{initialSession.label}</h2>
        <div className="muted">Review and start when ready.</div>
      </div>

      {prescriptions.map((p) => {
        const s = suggestions[p.exerciseId];
        const showSuggestion = s && open.has(p.exerciseId) && p.exerciseId === s.fromId;
        return (
          <div className="card" key={p.exerciseId}>
            <div className="stat-row">
              <span className="v">{p.name}</span>
              <span className="muted">
                {p.sets} × {p.repRange[0]}–{p.repRange[1]}{p.bodyweight ? '' : ` @ ${p.targetLoadKg} kg`}
              </span>
            </div>
            {showSuggestion && (
              <div className="flag" style={{ marginTop: 8 }}>
                <div className="t">Variety suggestion</div>
                <div className="d">{s.reason}</div>
                <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                  <button className="chip active-chip" onClick={() => accept(s)}>Switch</button>
                  <button className="chip" onClick={() => dismiss(s.fromId)}>Keep</button>
                </div>
              </div>
            )}
          </div>
        );
      })}

      <div className="card">
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="chip" onClick={onCancel}>Back</button>
          <button
            className="chip active-chip"
            onClick={() => onStart({ ...initialSession, prescriptions })}
          >
            Start guided session
          </button>
        </div>
      </div>
    </>
  );
}
