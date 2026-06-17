# Encompass — Design

## The one principle

**Targets are derived, never stored as independent copies.**

Every fragmentation problem in the current app stack comes from the same root
cause: each app stores its *own* idea of your goal and recomputes independently,
so they drift. Encompass has exactly one `Profile` and one pure function,
`recompute(profile, events) -> targets`. Everything visible in the UI is a field
of that returned `targets` object. Change the profile and the whole app
re-derives at once. Nothing can disagree because nothing computes independently.

## Components

### 1. Profile — single source of truth
Stats, goal + rate, protein target, training split, equipment, weak points,
trusted YouTube channels, dietary restrictions, injuries. This is the *only*
authored state. `weightKg` is auto-updated from scale events so even "current
weight" isn't manually duplicated.

### 2. Event log — append-only
Every food log, biometric reading, completed workout, and wellbeing check-in is
appended as an immutable `Event`. The engine never mutates history; it only reads
a recent window. This makes `recompute` reproducible and debuggable: same inputs,
same plan, every time.

### 3. Plan engine — pure recompute
`recompute(profile, events)` does five things:

1. **Adaptive TDEE** — estimates energy expenditure from your *actual* weight
   trend and intake over ~14 days, not a static BMR formula. The formula
   (Mifflin–St Jeor) is only a cold-start fallback until enough data exists. This
   is the same approach MacroFactor uses for macros, extended here to drive
   training and recovery too.
2. **Calorie + macro targets** — applies the goal's deficit/surplus and the
   protein-per-kg target.
3. **Wellbeing feedback loop** — reads the latest check-in. Sustained low energy
   + high hunger eases the deficit and raises a flag. *This is the part the
   incumbents skip*: mood becomes a control input, not a diary entry.
4. **Today's session** — builds a workout tilted toward `weakPoints`, deloaded if
   soreness is high.
5. **Video query** — emits `{ channels, muscles }` for the Training tab to search
   YouTube within the user's *own* trusted creators — the one genuinely novel
   surface vs. competitors who lock you into their library.

### 4. Biometrics adapters — many sources, one shape
Wearables fall into two camps:

| Camp | Examples | Access | PWA-friendly? |
|------|----------|--------|----------------|
| Cloud-native | Withings, Garmin, Fitbit, Oura, WHOOP, Polar | Vendor OAuth API, read server-side | ✅ yes |
| On-device only | **Apple Watch** | HealthKit, native app only | ❌ native required |

All adapters normalize to one event:
`{ source, type: 'steps'|'hr'|'sleep'|'weight'|'active_min', value, unit, ts }`.

- **WithingsAdapter** — direct OAuth + webhook. Matches the primary hardware today
  and sidesteps the flaky Strava sync entirely (Strava was never the right
  source — Withings has a real public API).
- **TerraAdapter** — one integration normalizing 500+ devices (Terra / Junction).
  Use this to support friends on any non-Apple watch without per-brand work.
- **HealthKitAdapter** — only reachable from a native iOS shell. Stubbed for the
  future native port; the HealthKit wall is Apple's and no web app or aggregator
  can climb it from the browser.

Because the engine only sees normalized events, swapping or adding a source is a
config change, not a rewrite.

### 5. AI provider — model-agnostic, deferred
The deterministic math (TDEE, macros) uses **no AI** — it must be cheap, exact,
and reproducible. AI is reserved for the *edges*: selecting/ranking YouTube
videos for relevance, interpreting free-text check-ins, generating the "why"
explanations in the Nutrition tab, and writing short natural-language summaries of
plan changes. These are low-creativity, structured-output tasks — a good fit for a
small, cheap model like Sonnet with low temperature. All of it sits behind an
`AIProvider` interface so the model (Anthropic, OpenAI, local, …) is swappable.
See the implementation plan for the full note.

## Tabs (all read-only views of `targets`)

- **Today** — remaining macros, today's session, active flags.
- **Training** — weekly plan, today's session, channel-filtered YouTube.
- **Nutrition** — log + targets vs. actual + a research/"why" feed.
- **Wellbeing** — the daily check-in; its answers append to the event log and
  feed step 3 above.
- **Profile** — edit the single source of truth; saving re-derives everything.
