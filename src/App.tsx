import { useEffect, useMemo, useState } from 'react';
import { recompute } from './engine/recompute';
import { FLAG_COPY } from './engine/flags';
import type { Profile, Scale5, Targets } from './engine/types';
import { sampleProfile } from './sampleData';
import { TrainingTab } from './training/TrainingTab';
import { FOOD_PRESETS } from './nutrition/foods';
import { DevicesSync } from './adapters/DevicesSync';
import { Ring } from './ui/Ring';
import { startOfDay } from './util/date';
import {
  appendEvent,
  deleteEvent,
  getEventsSince,
  getProfile,
  initStorage,
  putEvent,
  saveProfile,
  exportAll,
  importAll,
  getMeta,
  setMeta,
  type ExportBundle,
  type StoredEvent,
} from './storage/repo';

type TabKey = 'today' | 'training' | 'nutrition' | 'wellbeing' | 'profile';

const TABS: { key: TabKey; label: string; icon: string }[] = [
  { key: 'today', label: 'Today', icon: '☀️' },
  { key: 'training', label: 'Train', icon: '🏋️' },
  { key: 'nutrition', label: 'Food', icon: '🍎' },
  { key: 'wellbeing', label: 'Mind', icon: '🧘' },
  { key: 'profile', label: 'You', icon: '⚙️' },
];

const WINDOW_MS = 14 * 24 * 60 * 60 * 1000;
const STEP_GOAL = 10000;

interface FoodEntry { id: number; label: string; kcal: number; proteinG: number; ts: number }

export function App() {
  const [tab, setTab] = useState<TabKey>('today');
  const [profile, setProfile] = useState<Profile | null>(null);
  const [events, setEvents] = useState<StoredEvent[]>([]);
  const [ready, setReady] = useState(false);
  // Derived from the live clock; refreshed whenever the app regains focus so the
  // "today" filter stays correct across midnight / app resume (iOS suspends PWAs).
  const [todayStart, setTodayStart] = useState(startOfDay());

  async function loadEvents() {
    setEvents(await getEventsSince(Date.now() - WINDOW_MS));
  }

  async function reloadAll() {
    const p = await getProfile();
    if (p) setProfile(p);
    await loadEvents();
  }

  useEffect(() => {
    (async () => {
      await initStorage();
      let p = await getProfile();
      if (!p) {
        p = sampleProfile;
        await saveProfile(p);
      }
      setProfile(p);
      await loadEvents();
      setReady(true);
    })();
  }, []);

  // Re-derive "today" and reload when the app becomes visible/focused again.
  useEffect(() => {
    function onResume() {
      if (document.visibilityState === 'visible') {
        setTodayStart(startOfDay());
        loadEvents();
      }
    }
    document.addEventListener('visibilitychange', onResume);
    window.addEventListener('focus', onResume);
    return () => {
      document.removeEventListener('visibilitychange', onResume);
      window.removeEventListener('focus', onResume);
    };
  }, []);

  // Handle the Withings OAuth redirect (?code=...) on app load, regardless of tab.
  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get('code');
    if (!code) return;
    (async () => {
      const cfg = await getMeta<{ brokerBaseUrl?: string }>('withingsConfig');
      if (cfg?.brokerBaseUrl) {
        try {
          const res = await fetch(`${cfg.brokerBaseUrl.replace(/\/$/, '')}/withings/token`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ code, redirectUri: window.location.origin }),
          });
          await setMeta('withingsConnected', res.ok);
        } catch {
          await setMeta('withingsConnected', false);
        }
      }
      window.history.replaceState({}, '', window.location.pathname);
      setTab('profile');
    })();
  }, []);

  const targets = useMemo(() => (profile ? recompute(profile, events) : null), [profile, events]);

  const todayFood = useMemo<FoodEntry[]>(() => {
    return events
      .filter((e): e is StoredEvent & { kind: 'food' } => e.kind === 'food' && e.ts >= todayStart)
      .map((e) => ({ id: e.id, label: e.label ?? 'Food', kcal: e.kcal, proteinG: e.proteinG, ts: e.ts }))
      .sort((a, b) => b.ts - a.ts);
  }, [events, todayStart]);

  const todaySteps = useMemo(() => {
    const s = events.filter((e) => e.kind === 'biometric' && e.type === 'steps' && e.ts >= todayStart).map((e) => (e as { value: number }).value);
    return s.length ? Math.max(...s) : 0;
  }, [events, todayStart]);

  async function handleSaveProfile(next: Profile) {
    await saveProfile(next);
    if (!profile || profile.weightKg !== next.weightKg) {
      await appendEvent({ kind: 'biometric', type: 'weight', value: next.weightKg, ts: Date.now() });
    }
    setProfile(next);
    await loadEvents();
  }

  async function handleCheckin(energy: Scale5, hunger: Scale5, soreness: Scale5) {
    await appendEvent({ kind: 'checkin', energy, hunger, soreness, ts: Date.now() });
    await loadEvents();
  }

  async function handleAddFood(label: string, kcal: number, proteinG: number) {
    await appendEvent({ kind: 'food', atePct: 100, kcal, proteinG, label, ts: Date.now() });
    await loadEvents();
  }

  async function handleEditFood(id: number, ts: number, label: string, kcal: number, proteinG: number) {
    await putEvent({ kind: 'food', atePct: 100, kcal, proteinG, label, ts, id });
    await loadEvents();
  }

  async function handleDeleteFood(id: number) {
    await deleteEvent(id);
    await loadEvents();
  }

  if (!ready || !profile || !targets) {
    return <div className="app"><h1>Encompass</h1><p className="muted">Loading…</p></div>;
  }

  return (
    <div className="app">
      <h1>Encompass</h1>
      {tab === 'today' && <Today targets={targets} todayFood={todayFood} steps={todaySteps} />}
      {tab === 'training' && <TrainingTab />}
      {tab === 'nutrition' && (
        <Nutrition targets={targets} todayFood={todayFood} onAddFood={handleAddFood} onEditFood={handleEditFood} onDeleteFood={handleDeleteFood} />
      )}
      {tab === 'wellbeing' && <Wellbeing onCheckin={handleCheckin} />}
      {tab === 'profile' && (
        <>
          <DevicesSync onSynced={loadEvents} />
          <ProfileEditor profile={profile} onSave={handleSaveProfile} />
          <Backup onImported={reloadAll} />
        </>
      )}

      <nav className="tabbar">
        {TABS.map((t) => (
          <button key={t.key} className={tab === t.key ? 'active' : ''} onClick={() => setTab(t.key)}>
            <span className="tab-icon">{t.icon}</span>
            <span className="tab-label">{t.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}

function totals(food: FoodEntry[]) {
  return food.reduce((a, f) => ({ kcal: a.kcal + f.kcal, proteinG: a.proteinG + f.proteinG }), { kcal: 0, proteinG: 0 });
}

function Flags({ targets }: { targets: Targets }) {
  if (targets.flags.length === 0) return null;
  return (
    <>
      {targets.flags.map((f) => (
        <div className="flag" key={f}>
          <div className="t">{FLAG_COPY[f].title}</div>
          <div className="d">{FLAG_COPY[f].detail}</div>
        </div>
      ))}
    </>
  );
}

function Today({ targets, todayFood, steps }: { targets: Targets; todayFood: FoodEntry[]; steps: number }) {
  const eaten = totals(todayFood);
  const left = Math.max(targets.kcal - eaten.kcal, 0);
  return (
    <>
      <Flags targets={targets} />
      <div className="card" style={{ textAlign: 'center', paddingTop: 22, paddingBottom: 22 }}>
        <Ring value={eaten.kcal} max={targets.kcal} size={168} stroke={15} color="var(--c-cal)" top="Calories" main={`${left}`} sub="kcal left" />
        <div className="ring-row" style={{ marginTop: 18 }}>
          <div style={{ textAlign: 'center' }}>
            <Ring value={eaten.proteinG} max={targets.proteinG} size={96} color="var(--c-pro)" main={`${eaten.proteinG}`} sub={`/${targets.proteinG}g`} />
            <div className="ring-label">Protein</div>
          </div>
          <div style={{ textAlign: 'center' }}>
            <Ring value={steps} max={STEP_GOAL} size={96} color="var(--c-act)" main={steps >= 1000 ? `${(steps / 1000).toFixed(1)}k` : `${steps}`} sub="steps" />
            <div className="ring-label">Activity</div>
          </div>
        </div>
        <div className="muted" style={{ marginTop: 16 }}>
          {eaten.kcal} eaten · target {targets.kcal} · TDEE {targets.tdee} kcal
        </div>
      </div>
    </>
  );
}

function Nutrition({
  targets, todayFood, onAddFood, onEditFood, onDeleteFood,
}: {
  targets: Targets;
  todayFood: FoodEntry[];
  onAddFood: (label: string, kcal: number, proteinG: number) => Promise<void>;
  onEditFood: (id: number, ts: number, label: string, kcal: number, proteinG: number) => Promise<void>;
  onDeleteFood: (id: number) => Promise<void>;
}) {
  const [label, setLabel] = useState('');
  const [kcal, setKcal] = useState('');
  const [protein, setProtein] = useState('');
  const [editing, setEditing] = useState<{ id: number; ts: number } | null>(null);
  const eaten = totals(todayFood);

  function reset() { setLabel(''); setKcal(''); setProtein(''); setEditing(null); }

  async function submit() {
    const k = Number(kcal); const p = Number(protein);
    if (!k && !p) return;
    if (editing) await onEditFood(editing.id, editing.ts, label.trim() || 'Food', k || 0, p || 0);
    else await onAddFood(label.trim() || 'Food', k || 0, p || 0);
    reset();
  }

  function startEdit(f: FoodEntry) {
    setEditing({ id: f.id, ts: f.ts });
    setLabel(f.label === 'Food' ? '' : f.label);
    setKcal(String(f.kcal));
    setProtein(String(f.proteinG));
  }

  return (
    <>
      <div className="card">
        <div className="ring-row">
          <div style={{ textAlign: 'center' }}>
            <Ring value={eaten.kcal} max={targets.kcal} size={120} stroke={12} color="var(--c-cal)" main={`${Math.max(targets.kcal - eaten.kcal, 0)}`} sub="kcal left" />
            <div className="ring-label">{eaten.kcal} / {targets.kcal}</div>
          </div>
          <div style={{ textAlign: 'center' }}>
            <Ring value={eaten.proteinG} max={targets.proteinG} size={120} stroke={12} color="var(--c-pro)" main={`${eaten.proteinG}`} sub={`/${targets.proteinG}g`} />
            <div className="ring-label">Protein</div>
          </div>
        </div>
      </div>

      <div className="card">
        <h2>{editing ? 'Edit food' : 'Add food'}</h2>
        <div className="stat-row"><span className="muted">Name</span>
          <input type="text" value={label} style={{ width: '60%' }} onChange={(e) => setLabel(e.target.value)} /></div>
        <div className="stat-row"><span className="muted">Calories</span>
          <input type="number" value={kcal} style={{ width: 100 }} onChange={(e) => setKcal(e.target.value)} /></div>
        <div className="stat-row"><span className="muted">Protein (g)</span>
          <input type="number" value={protein} style={{ width: 100 }} onChange={(e) => setProtein(e.target.value)} /></div>
        <div style={{ marginTop: 14, display: 'flex', gap: 10, alignItems: 'center' }}>
          <button className="btn-primary" onClick={submit}>{editing ? 'Update' : 'Add entry'}</button>
          {editing && <button className="chip" onClick={reset}>Cancel</button>}
        </div>
        {!editing && (
          <>
            <div className="muted" style={{ marginTop: 14 }}>Quick add</div>
            <div style={{ marginTop: 6 }}>
              {FOOD_PRESETS.map((f) => (
                <button key={f.label} className="chip" onClick={() => onAddFood(f.label, f.kcal, f.proteinG)}>{f.label}</button>
              ))}
            </div>
          </>
        )}
      </div>

      <div className="card">
        <h2>Logged today</h2>
        {todayFood.length === 0 ? (
          <p className="muted">Nothing logged yet. Logging unlocks measured TDEE (vs the formula estimate).</p>
        ) : (
          todayFood.map((f) => (
            <div className="stat-row" key={f.id}>
              <span className="muted">{f.label}</span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="v">{f.kcal} kcal · {f.proteinG} g</span>
                <button className="chip" onClick={() => startEdit(f)}>Edit</button>
                <button className="chip" onClick={() => onDeleteFood(f.id)}>Delete</button>
              </span>
            </div>
          ))
        )}
      </div>
    </>
  );
}

function Wellbeing({ onCheckin }: { onCheckin: (e: Scale5, h: Scale5, s: Scale5) => Promise<void> }) {
  const [energy, setEnergy] = useState<Scale5>(3);
  const [hunger, setHunger] = useState<Scale5>(3);
  const [soreness, setSoreness] = useState<Scale5>(3);
  const [saved, setSaved] = useState(false);

  async function submit() { await onCheckin(energy, hunger, soreness); setSaved(true); }

  return (
    <>
      {saved && (
        <div className="flag"><div className="t">Check-in saved</div><div className="d">This feeds straight into your Today targets — it's a sensor, not a journal.</div></div>
      )}
      <div className="card">
        <h2>Daily check-in</h2>
        <Slider label="Energy" value={energy} onChange={setEnergy} />
        <Slider label="Hunger" value={hunger} onChange={setHunger} />
        <Slider label="Soreness" value={soreness} onChange={setSoreness} />
        <div style={{ marginTop: 16 }}>
          <button className="btn-primary" onClick={submit}>Save check-in</button>
        </div>
        <p className="muted">Low energy + high hunger over several days eases your deficit. High soreness triggers a deload.</p>
      </div>
    </>
  );
}

function Slider({ label, value, onChange }: { label: string; value: Scale5; onChange: (v: Scale5) => void }) {
  return (
    <div className="stat-row">
      <span className="muted">{label}</span>
      <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <input type="range" min={1} max={5} value={value} onChange={(e) => onChange(Number(e.target.value) as Scale5)} />
        <span className="v" style={{ width: 14 }}>{value}</span>
      </span>
    </div>
  );
}

function ProfileEditor({ profile, onSave }: { profile: Profile; onSave: (p: Profile) => Promise<void> }) {
  const [d, setD] = useState<Profile>(profile);
  const [saved, setSaved] = useState(false);

  function set<K extends keyof Profile>(key: K, value: Profile[K]) { setSaved(false); setD((prev) => ({ ...prev, [key]: value })); }
  const csv = (a: string[]) => a.join(', ');
  const fromCsv = (s: string) => s.split(',').map((t) => t.trim()).filter(Boolean);
  async function save() { await onSave(d); setSaved(true); }

  return (
    <>
      {saved && (
        <div className="flag"><div className="t">Profile saved</div><div className="d">Every tab re-derives from this — one source of truth.</div></div>
      )}
      <div className="card">
        <h2>Profile — the single source of truth</h2>
        <Field label="Goal">
          <select value={d.goal} onChange={(e) => set('goal', e.target.value as Profile['goal'])}>
            <option value="lose">lose</option><option value="maintain">maintain</option><option value="gain">gain</option>
          </select>
        </Field>
        <NumField label="Rate (kg/week)" value={d.rateKgPerWeek} step={0.05} onChange={(v) => set('rateKgPerWeek', v)} />
        <NumField label="Weight (kg)" value={d.weightKg} step={0.1} onChange={(v) => set('weightKg', v)} />
        <NumField label="Height (cm)" value={d.heightCm} onChange={(v) => set('heightCm', v)} />
        <NumField label="Age" value={d.age} onChange={(v) => set('age', v)} />
        <Field label="Sex">
          <select value={d.sex} onChange={(e) => set('sex', e.target.value as Profile['sex'])}>
            <option value="m">m</option><option value="f">f</option>
          </select>
        </Field>
        <NumField label="Protein (g/kg)" value={d.proteinGPerKg} step={0.1} onChange={(v) => set('proteinGPerKg', v)} />
        <NumField label="Training days/week" value={d.daysPerWeek} onChange={(v) => set('daysPerWeek', v)} />
        <Field label="Split">
          <select value={d.split} onChange={(e) => set('split', e.target.value as Profile['split'])}>
            <option value="full">full</option><option value="upper_lower">upper_lower</option><option value="ppl">ppl</option>
          </select>
        </Field>
        <TextField label="Weak points" value={csv(d.weakPoints)} onChange={(v) => set('weakPoints', fromCsv(v))} />
        <TextField label="Equipment" value={csv(d.equipment)} onChange={(v) => set('equipment', fromCsv(v))} />
        <TextField label="YouTube channels" value={csv(d.youtubeChannels)} onChange={(v) => set('youtubeChannels', fromCsv(v))} />
        <TextField label="Dietary restrictions" value={csv(d.dietaryRestrictions)} onChange={(v) => set('dietaryRestrictions', fromCsv(v))} />
        <TextField label="Injuries" value={csv(d.injuries)} onChange={(v) => set('injuries', fromCsv(v))} />
        <div style={{ marginTop: 16 }}>
          <button className="btn-primary" onClick={save}>Save profile</button>
        </div>
      </div>
    </>
  );
}

function Backup({ onImported }: { onImported: () => Promise<void> }) {
  const [msg, setMsg] = useState('');

  async function doExport() {
    const bundle = await exportAll();
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `encompass-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setMsg('Backup downloaded.');
  }

  async function doImport(file: File) {
    try {
      const bundle = JSON.parse(await file.text()) as ExportBundle;
      if (bundle?.version !== 1 || !Array.isArray(bundle.events)) {
        setMsg('That file is not a valid Encompass backup.');
        return;
      }
      await importAll(bundle);
      await onImported();
      setMsg(`Restored ${bundle.events.length} entries${bundle.profile ? ' + profile' : ''}.`);
    } catch {
      setMsg('Could not read that file.');
    }
  }

  return (
    <div className="card">
      <h2>Backup</h2>
      <p className="muted">
        Your data lives only on this device. Export a file to keep it safe or move it to a new phone / address.
      </p>
      {msg && <div className="flag"><div className="d">{msg}</div></div>}
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <button className="btn-primary" onClick={doExport}>Export backup</button>
        <label className="chip" style={{ cursor: 'pointer' }}>
          Import backup
          <input
            type="file"
            accept="application/json,.json"
            style={{ display: 'none' }}
            onChange={(e) => { const f = e.target.files?.[0]; if (f) doImport(f); e.target.value = ''; }}
          />
        </label>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="stat-row"><span className="muted">{label}</span>{children}</div>;
}
function NumField({ label, value, step, onChange }: { label: string; value: number; step?: number; onChange: (v: number) => void }) {
  return <Field label={label}><input type="number" step={step ?? 1} value={value} style={{ width: 100 }} onChange={(e) => onChange(Number(e.target.value))} /></Field>;
}
function TextField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return <Field label={label}><input type="text" value={value} style={{ width: '60%' }} onChange={(e) => onChange(e.target.value)} /></Field>;
}
