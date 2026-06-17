import { useEffect, useMemo, useState } from 'react';
import {
  appendEvent,
  getAllExerciseStates,
  getEventsSince,
  getExerciseState,
  getLibrary,
  initStorage,
  upsertExerciseState,
} from '../storage/repo';
import { buildSession } from './sessionBuilder';
import { updateExerciseState } from './progression';
import { recommendFocus, recommendedMuscles, type MuscleRecommendation } from './balance';
import { suggestRotation, type RotationSuggestion } from './rotation';
import { SessionRunner } from './SessionRunner';
import { SessionPreview } from './SessionPreview';
import { BodyMap } from './BodyMap';
import type { Exercise, ExerciseState, GeneratedSession, Muscle, PerformedExercise, TrainingContext } from './types';

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export function TrainingTab() {
  const [library, setLibrary] = useState<Exercise[]>([]);
  const [states, setStates] = useState<ExerciseState[]>([]);
  const [recs, setRecs] = useState<MuscleRecommendation[]>([]);
  const [context, setContext] = useState<TrainingContext>('gym');
  const [focus, setFocus] = useState<Muscle[]>([]);
  const [session, setSession] = useState<GeneratedSession | null>(null);
  const [started, setStarted] = useState(false);
  const [suggestions, setSuggestions] = useState<Record<string, RotationSuggestion>>({});
  const [savedMsg, setSavedMsg] = useState<string>('');
  const [pickedInitial, setPickedInitial] = useState(false);

  async function refresh() {
    setStates(await getAllExerciseStates());
    setRecs(recommendFocus(await getEventsSince(Date.now() - WEEK_MS)));
  }

  useEffect(() => {
    (async () => {
      await initStorage();
      setLibrary(await getLibrary());
      await refresh();
    })();
  }, []);

  useEffect(() => {
    if (!pickedInitial && recs.length > 0) {
      setFocus(recommendedMuscles(recs).slice(0, 4));
      setPickedInitial(true);
    }
  }, [recs, pickedInitial]);

  const stateMap = useMemo(() => new Map(states.map((s) => [s.exerciseId, s])), [states]);
  const recommended = useMemo(() => recommendedMuscles(recs), [recs]);
  const recovering = useMemo(
    () => recs.filter((r) => r.status === 'recovering').map((r) => r.muscle),
    [recs],
  );

  function toggle(m: Muscle) {
    setFocus((prev) => (prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m]));
  }

  function generate() {
    setSavedMsg('');
    const s = buildSession({ focus, context, library, states: stateMap });
    const sugg: Record<string, RotationSuggestion> = {};
    for (const p of s.prescriptions) {
      const ex = library.find((e) => e.id === p.exerciseId);
      if (!ex) continue;
      const r = suggestRotation(ex, stateMap.get(p.exerciseId), library, stateMap, context);
      if (r) sugg[p.exerciseId] = r;
    }
    setSuggestions(sugg);
    setStarted(false);
    setSession(s);
  }

  async function complete(performed: PerformedExercise[]) {
    const ts = Date.now();
    for (const perf of performed) {
      const prev = await getExerciseState(perf.exerciseId);
      await upsertExerciseState(updateExerciseState(prev, perf, ts));
      const ex = library.find((e) => e.id === perf.exerciseId);
      await appendEvent({ kind: 'workout', muscles: ex?.primaryMuscles ?? [], sets: perf.reps.length, ts });
    }
    await refresh();
    setSession(null);
    setStarted(false);
    setSavedMsg('Session saved — weights and recommendations are now updated from your feedback.');
  }

  if (session && started) {
    return <SessionRunner session={session} onComplete={complete} onCancel={() => { setSession(null); setStarted(false); }} />;
  }
  if (session && !started) {
    return (
      <SessionPreview
        initialSession={session}
        suggestions={suggestions}
        library={library}
        onStart={(s) => { setSession(s); setStarted(true); }}
        onCancel={() => setSession(null)}
      />
    );
  }

  const topRecs = recs.filter((r) => r.status === 'recommended').slice(0, 4);

  return (
    <>
      {savedMsg && <div className="flag"><div className="t">Saved</div><div className="d">{savedMsg}</div></div>}

      <div className="card">
        <h2>What to train today</h2>
        <BodyMap selected={focus} recommended={recommended} recovering={recovering} onToggle={toggle} />
      </div>

      {topRecs.length > 0 && (
        <div className="card">
          <h2>Suggested focus</h2>
          {topRecs.map((r) => (
            <div className="stat-row" key={r.muscle}>
              <span className="v" style={{ textTransform: 'capitalize' }}>{r.muscle.replace('_', ' ')}</span>
              <span className="muted">{r.reason}</span>
            </div>
          ))}
        </div>
      )}

      <div className="card">
        <h2>Plan it</h2>
        <div className="muted">Where are you training?</div>
        <div style={{ display: 'flex', gap: 8, margin: '6px 0 14px' }}>
          {(['gym', 'home', 'hybrid'] as TrainingContext[]).map((c) => (
            <button key={c} className={context === c ? 'chip active-chip' : 'chip'} onClick={() => setContext(c)}>
              {c}
            </button>
          ))}
        </div>
        <div className="muted">
          Selected: {focus.length ? focus.map((m) => m.replace('_', ' ')).join(', ') : 'tap the body map above'}
        </div>
        <div style={{ marginTop: 14 }}>
          <button
            className="chip active-chip"
            onClick={generate}
            disabled={focus.length === 0 || library.length === 0}
          >
            Generate guided session
          </button>
        </div>
      </div>

      {states.length > 0 && (
        <div className="card">
          <h2>Your progression memory</h2>
          <div className="muted">Compact, persistent — drives next session's weights.</div>
          {states
            .slice()
            .sort((a, b) => b.lastPerformedTs - a.lastPerformedTs)
            .map((s) => (
              <div className="stat-row" key={s.exerciseId}>
                <span className="muted">{s.exerciseId.replace(/_/g, ' ')}</span>
                <span className="v">
                  {s.lastLoadKg > 0 ? `${s.lastLoadKg} kg` : 'bodyweight'} · {s.lastFeedback.replace('_', ' ')}
                </span>
              </div>
            ))}
        </div>
      )}
    </>
  );
}
