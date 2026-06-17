import { useState } from 'react';
import { VideoBlock } from './VideoBlock';
import type { Feedback, GeneratedSession, PerformedExercise, Prescription } from './types';

interface Log {
  reps: number[];
  loadKg: number;
  feedback?: Feedback;
}

function initLog(p: Prescription): Log {
  return { reps: Array.from({ length: p.sets }, () => p.repRange[0]), loadKg: p.targetLoadKg };
}

const FEEL: { key: Feedback; label: string }[] = [
  { key: 'too_heavy', label: 'Too heavy' },
  { key: 'just_right', label: 'Just right' },
  { key: 'too_easy', label: 'Too easy' },
];

export function SessionRunner({
  session,
  onComplete,
  onCancel,
}: {
  session: GeneratedSession;
  onComplete: (performed: PerformedExercise[]) => void;
  onCancel: () => void;
}) {
  const [i, setI] = useState(0);
  const [logs, setLogs] = useState<Log[]>(() => session.prescriptions.map(initLog));

  const p = session.prescriptions[i];
  const log = logs[i];
  const last = i === session.prescriptions.length - 1;
  const isVideo = p.modality === 'video_follow';

  function update(patch: Partial<Log>) {
    setLogs((prev) => prev.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));
  }
  function setRep(setIdx: number, val: number) {
    update({ reps: log.reps.map((r, idx) => (idx === setIdx ? val : r)) });
  }

  function next() {
    if (last) {
      const performed: PerformedExercise[] = session.prescriptions.map((pr, idx) => ({
        exerciseId: pr.exerciseId,
        reps: logs[idx].reps,
        loadKg: logs[idx].loadKg,
        feedback: logs[idx].feedback ?? 'just_right',
      }));
      onComplete(performed);
    } else {
      setI((n) => n + 1);
    }
  }

  return (
    <div className="card">
      <div className="muted">
        Exercise {i + 1} of {session.prescriptions.length} · {session.label}
      </div>
      <h2 style={{ fontSize: 18, marginTop: 4 }}>{p.name}</h2>

      <div className="muted">
        Target: {p.sets} × {p.repRange[0]}–{p.repRange[1]}
        {p.bodyweight ? ' reps' : ` @ ${p.targetLoadKg} kg`}
        {p.isNew ? ' · new' : ''}
      </div>
      {p.note && <p className="muted">{p.note}</p>}

      <VideoBlock exerciseId={p.exerciseId} name={p.name} modality={p.modality} formVideoUrl={p.formVideoUrl} prominent={isVideo} />

      {isVideo ? (
        <p className="muted" style={{ marginTop: 12 }}>Follow along with the video, then continue.</p>
      ) : (
        <>
          {!p.bodyweight && (
            <div className="stat-row" style={{ marginTop: 8 }}>
              <span className="muted">Weight used (kg)</span>
              <input type="number" value={log.loadKg} style={{ width: 80 }} onChange={(e) => update({ loadKg: Number(e.target.value) })} />
            </div>
          )}
          {log.reps.map((r, idx) => (
            <div className="stat-row" key={idx}>
              <span className="muted">Set {idx + 1} · reps</span>
              <input type="number" value={r} style={{ width: 80 }} onChange={(e) => setRep(idx, Number(e.target.value))} />
            </div>
          ))}

          <div style={{ marginTop: 16 }}>
            <div className="muted" style={{ marginBottom: 8 }}>How did that feel?</div>
            <div className="seg">
              {FEEL.map((f) => (
                <button key={f.key} className={log.feedback === f.key ? 'sel' : ''} onClick={() => update({ feedback: f.key })}>
                  {f.label}
                </button>
              ))}
            </div>
            {log.feedback && (
              <div className="muted" style={{ marginTop: 6 }}>
                Noted — this sets next session's weight for {p.name}.
              </div>
            )}
          </div>
        </>
      )}

      <div style={{ display: 'flex', gap: 10, marginTop: 18, alignItems: 'center' }}>
        <button className="chip" onClick={onCancel}>Cancel</button>
        <button className="btn-primary" style={{ marginLeft: 'auto' }} onClick={next}>
          {last ? 'Finish & save' : 'Next exercise'}
        </button>
      </div>
    </div>
  );
}
