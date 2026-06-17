# Encompass — Implementation Plan

## Phases

### Phase 0 — Scaffold (this commit)
Types, pure engine, flags module, adapter interfaces (Withings + Terra + HealthKit
stubs), model-agnostic AI provider stub, and a runnable PWA shell with five tabs
reading mock data. Goal: a coherent skeleton you can run and reason about.

### Phase 1 — Interactive layer + real data, locally
The scaffold is read-only. This phase makes it actually usable with **zero AI and
zero API keys** — everything here is manual entry + deterministic math.
- **Persistence**: store `Profile` and the event log in IndexedDB so entries
  survive a refresh. (Graduate to a backend — Supabase free tier — only when you
  need webhooks/cross-device.)
- **Profile editing**: a form that writes the single source of truth; saving
  re-derives every tab.
- **Food log**: a minimal form (calories + protein) that appends `food` events —
  the engine already consumes this shape. Makes adaptive TDEE real.
- **Wellbeing check-in**: sliders (energy/hunger/soreness) that append `checkin`
  events and visibly move tomorrow's targets.
- **Withings adapter (optional this phase)**: OAuth web flow + webhook receiver,
  mapping Withings measures to normalized biometric events.

### Phase 2 — Training module
This is the largest module; it has its own design doc: **see `TRAINING.md`**.
Summary of build order:
- Exercise library JSON + `ExerciseState` store (the bounded, persistent
  progression memory).
- Progression math (double progression + 3-button feedback) with unit tests.
- Guided session runner (step-by-step, set logging, form video, feedback).
- Balance engine + body-map muscle picker ("what should I train today?").
- Variety/rotation, then gym/home/hybrid contexts with video integration.
- YouTube: save/import-by-URL + tag-to-muscle (no AI); optional API search later.

### Phase 3 — Wellbeing loop
- Daily check-in UI → events. Confirm the loop visibly moves targets.
- Add the "why" summaries (first place AI earns its keep — see note below).

### Phase 4 — Universal devices (optional)
- Add `TerraAdapter` to support Garmin/Fitbit/Oura/etc. with one integration.

### Phase 5 — Native port (only if Apple Watch data is essential)
- Thin SwiftUI shell, `HealthKitAdapter`. Engine and types reused unchanged.

---

## Storage & persistence (local-first)

**Decision: IndexedDB on-device, no server.** All data lives in the browser's
per-origin storage on the user's phone — matching the local-only preference. The
current scaffold persists nothing (in-memory only); a refresh resets it. Phase 1
replaces that with IndexedDB.

- **Use IndexedDB** (via a thin wrapper — `idb` preferred, or `Dexie` if richer
  queries are wanted) for `Profile`, the event log, and per-exercise
  `ExerciseState`. Not `localStorage` (too small, strings only) beyond maybe a
  single "active profile id" key.
- **No permission prompt needed** — IndexedDB is available by default; you just
  write to it.
- **Object stores**: `profile` (single record), `events` (append-only, indexed by
  `ts`), `exerciseState` (keyed by `exerciseId`), `exerciseLibrary` (seeded once
  from the static JSON).
- **Durability**: call `navigator.storage.persist()` to reduce eviction risk;
  encourage "Add to Home Screen" (installed PWA storage is far more durable than a
  plain Safari tab, which iOS may evict after ~7 days of non-use).
- **Backup/portability**: ship a one-tap JSON **export** (and import) of `profile`
  + `events` + `exerciseState`. Cheap, builds trust with health data, and the only
  protection against per-device/per-browser loss until optional cloud sync exists.
- **Cloud sync is explicitly out of scope for local-first.** If added later
  (Supabase), keep IndexedDB as the source of truth and sync as a background
  mirror, so the app still works fully offline.

## Data retention strategy (anti-bloat)

The app must stay lean without losing the history that makes it smart. Three data
tiers, three lifecycles (full detail for training in `TRAINING.md §2`):

| Tier | Examples | Lifecycle | Why |
|------|----------|-----------|-----|
| **Derived state** | per-exercise last load/reps/feel, latest weight, est. 1RM | **Persist forever** | Tiny + bounded (one record per exercise/metric). This is the "memory" that advises next time. |
| **Rolling log** | session events, food logs, daily check-ins | **Keep ~14 days**, then prune or roll up to weekly summaries | Only needed for recency/recovery/volume and adaptive-TDEE windows. |
| **Raw streams** | minute-level HR/steps from wearable | **Downsample to daily**, discard raw after a few days | High volume, low long-term value. |

Key principle (answers "won't old workout data bloat the app?"): **prune raw and
detailed logs, but keep the small derived state.** Bloat comes from unbounded raw
history, not from the bounded per-exercise records. So progression intelligence
costs almost nothing to retain. Implement pruning as a scheduled compaction pass
(on app open or a daily task) that rolls the rolling log into weekly aggregates and
drops raw biometrics past the window.

## Cross-cutting considerations (decide before scaling up)

- **Units**: support kg/lb and km/mi from day one — it leaks into every screen if
  retrofitted. Store canonical (kg, metric); convert at the view layer.
- **Injuries/constraints**: a profile field that *filters* exercise selection, not
  just a note. Feed it into session generation.
- **Privacy / health data**: this is sensitive personal data. Default to
  local-first storage; if/when a backend is added, encrypt at rest, make export
  and delete trivial, and keep third-party data (Withings/Terra) scoped to the
  minimum needed. Document what leaves the device.
- **Offline-first**: it's a PWA — the deterministic core (logging, math, guided
  session) must work with no network. Only video search and cloud sync need it.
- **iOS PWA limits**: background sync and push notifications are restricted for
  home-screen web apps on iOS. Don't design core flows around reliable background
  notifications; treat reminders as best-effort or a reason to consider the native
  port later.
- **Testing**: the engine and progression math are pure functions — unit-test them
  thoroughly (cold start, deficit/surplus, deload, progression edge cases). This
  is the cheapest place to prevent silent wrong advice.
- **Onboarding**: first-run flow to populate the Profile (the single source of
  truth) and equipment-per-location. Everything downstream depends on it.
- **Accessibility**: the body map especially needs labelled, keyboard-navigable
  regions; don't make muscle selection mouse/touch-only.
- **Data portability**: one-tap export of Profile + history (JSON). Builds trust
  and is cheap while the schema is small.

---

## Open questions & notes for later

### NOTE: Where AI comes in, and using a cheap model (answer: yes, possible)
The engine math is deliberately **AI-free** — TDEE, deficit, and macros are plain
arithmetic that must be exact, cheap, and reproducible. Sending those to a model
would add cost, latency, and non-determinism for no benefit.

AI is used only at the **edges**, and these are low-creativity, structured,
step-following tasks — exactly what a small/cheap model like **Sonnet** at low
temperature is good at:
1. **Video relevance** — rank/select from YouTube search results for "does this
   match today's target muscles and the user's level?"
2. **Free-text check-in parsing** — turn "felt wiped, not hungry" into structured
   `{ energy, hunger, soreness }` if we ever allow free text instead of sliders.
3. **Nutrition "why" feed** — short, sourced explanations tied to the user's
   current plan.
4. **Plan-change summaries** — "Calories went up 150 because energy was low 3 days
   running." One or two sentences.

Keep prompts deterministic: explicit instructions, JSON output schemas,
temperature ~0. No open-ended creativity required. This keeps cost low and output
predictable.

### NOTE: Model-agnostic provider
All AI calls go through `src/ai/provider.ts` (`AIProvider` interface). The app
depends only on the interface, never on a vendor SDK. Concrete providers
(`AnthropicProvider`, `OpenAIProvider`, a local/Ollama provider, …) are injected
at startup. To switch models, swap the implementation — no app code changes.
A `MockProvider` is included so the app runs with zero API keys during dev.

### NOTE: What `flag('diet_break_suggested')` is for, and flag lifecycle
**Purpose.** Flags are *signals from the engine to the UI* explaining why the plan
changed and what to surface. `diet_break_suggested` says: "sustained low energy +
high hunger detected — consider a maintenance break." The Today/Wellbeing tabs can
render a gentle banner; the Nutrition tab can soften the deficit messaging.

**Will the flag ever be removed? — Yes, automatically, and that's by design.**
Because `recompute` is a *pure function*, it returns the complete set of currently
applicable flags from scratch on every run. Flags are **derived, not stored**.
The next time the engine runs and the triggering condition no longer holds (energy
recovered, hunger normalized), the flag simply isn't emitted — there's no separate
"remove flag" step and no stale state to clean up. This is the same
single-source-of-truth principle applied to signals: a flag is never a fact you
have to remember to retract.

**One nuance to decide later (deliberately deferred):** purely-derived flags can
"flicker" — appear one day, vanish the next, reappear. Two optional refinements:
- *Hysteresis*: require the condition to hold N days before raising, and N good
  days before dropping (reduces flicker; recommended for `diet_break_suggested`).
- *Acknowledgement*: if a flag should stay dismissed after the user taps "got it,"
  store the acknowledgement as an `Event` (e.g. `{ kind:'ack', flag, ts }`) and
  have `recompute` suppress it for a cooldown window. This keeps flags derived
  while still respecting a user dismissal. Not needed for the scaffold.

### NOTE: Storage progression
Start in-PWA (IndexedDB) → add Supabase when webhooks/cross-device are needed.
Keep `Profile` and `events` as the only persisted entities; targets are always
recomputed, never persisted.

### NOTE: HealthKit reality check
No web app or third-party aggregator can read HealthKit from the browser. The only
path to Apple Watch-exclusive metrics is a native app. Don't architect around
expecting this from the PWA.

---

## Withings live sync — token broker contract

The client adapter (`src/adapters/withings.ts`) is complete: it builds the OAuth
authorize URL, maps Withings measures/activity to normalized events, and runs in a
deterministic **mock mode** with zero setup (the "Try demo sync" button). The
sync service (`src/adapters/sync.ts`) dedupes one value per metric per day and
appends biometric events.

What's left for *live* data is a tiny **serverless token broker**, because a
browser PWA cannot safely hold the Withings client secret. The broker holds the
secret and exposes two endpoints the client expects:

1. `POST {broker}/withings/token` — body `{ code, redirectUri }`. Exchanges the
   OAuth code for tokens (server-side, with the secret), stores/refreshes them,
   returns a session the client can use.
2. `GET {broker}/withings/data?since=<unixSeconds>` — returns
   `{ measures, activity }` in raw Withings shape (the adapter maps them). The
   broker attaches the access token and refreshes it as needed.

Any host works (Vercel/Netlify/Cloudflare function). Until it exists, demo sync
demonstrates the full pipeline end to end. The same `BiometricsSource` interface
means a `TerraAdapter` (universal devices) can be added later without touching the
sync service or the engine.
