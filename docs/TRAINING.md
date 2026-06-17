# Encompass — Training Module Design

This is the deepest module and the main reason to build the app. Goal: turn "I
don't know what to do at the gym" into a **guided, progressive, varied** session,
working for gym, home, or a mix — while advising weight/reps from your own history
and staying lean on stored data.

This doc is written to hand to an implementer (e.g. Claude Code). It defines the
data model, the algorithms, the screens, and the build order.

---

## 1. Design goals (from the user's real situation)

The user's current routine: warmup (treadmill/stairs ~15 min) → arms (~10–15 min)
→ reverse crunches → abs (video or freeform) → cooldown. Pain points, in their
words:

- "I don't know what to do based on previous workouts."
- "My approach lacks variety."
- "I'm bad at incorporating new things or knowing what to do."
- Wants a **guided** workout for equipment, with **form videos**, plus videos for
  free-standing/home exercises, and a way to **combine gym + home**.
- Wants reps/sets/weight **advised by previous workouts**, and a quick
  **end-of-exercise feedback** (too heavy / just right / too easy) to inform the
  next session.

So the module must do four things well: (a) **decide what to train**, (b) **guide
the session step by step**, (c) **autoregulate load** from feedback + history, and
(d) **inject variety** without breaking progression.

---

## 2. Data model & retention (the anti-bloat design)

Three categories, three lifecycles. This directly answers "won't old data bloat
the app?" — yes for raw logs, no for derived state.

### Tier A — Exercise state (PERSISTENT, bounded)
One compact record **per exercise the user has performed**. This is the
progression memory. Bounded by the number of distinct exercises (dozens), so it
never grows unbounded and is never auto-deleted.

```typescript
interface ExerciseState {
  exerciseId: string;
  lastLoadKg: number;          // working weight last time
  lastReps: number[];          // reps achieved per set, last session
  lastFeedback: 'too_heavy' | 'just_right' | 'too_easy';
  estimated1RM: number;        // Epley, for trend + load math
  lastPerformedTs: number;
  sessionsLogged: number;      // for "time to rotate for variety" logic
}
```

### Tier B — Rolling training log (WINDOWED, prunable)
Session-level events for the **last ~14 days**, used only for recency / recovery /
weekly-volume decisions ("what should I train today?"). Older entries are pruned
or rolled up into a weekly per-muscle volume summary. The user's instinct is right
here: beyond ~1–2 weeks the *session-by-session* detail isn't needed for
scheduling.

```typescript
interface WorkoutEvent {
  ts: number;
  exerciseId: string;
  muscles: string[];
  sets: number;
  modality: Modality;
}
```

### Tier C — Raw biometrics (DOWNSAMPLED aggressively)
Minute-level HR/steps from the wearable get aggregated to **daily summaries**;
discard the raw stream after a few days. Only daily aggregates persist.

**Net effect:** the only thing that lives forever is Tier A, which is tiny. Memory
stays flat while the app still "remembers" how to progress every exercise.

---

## 3. Exercise library

A static, shippable dataset (JSON) — the backbone of variety and substitution.

```typescript
type Modality = 'machine' | 'free_weight' | 'cable' | 'bodyweight' | 'video_follow';
type Pattern = 'horizontal_push' | 'vertical_push' | 'horizontal_pull'
  | 'vertical_pull' | 'squat' | 'hinge' | 'lunge' | 'carry' | 'core' | 'isolation';

interface Exercise {
  id: string;
  name: string;
  primaryMuscles: string[];     // e.g. ['biceps']
  secondaryMuscles: string[];
  pattern: Pattern;
  equipment: string[];          // [] = bodyweight
  modality: Modality;
  difficulty: 1 | 2 | 3;
  formVideoUrl?: string;        // canonical "how to" demo
  homeAlternativeId?: string;   // same target, no equipment
  defaultRepRange: [number, number];
}
```

Why this shape:
- **`pattern` + `primaryMuscles`** drive *substitution*: swap an exercise for a
  different one hitting the same muscle/pattern → variety without losing the
  training stimulus.
- **`equipment` + `modality`** drive *gym vs home filtering*.
- **`homeAlternativeId`** lets any gym exercise degrade gracefully to a home
  version (e.g. cable curl → resistance-band curl).
- **`formVideoUrl`** is the "show me how" link; for `video_follow` modality the
  video *is* the exercise (their abs-video case).

Seed it with ~60–100 exercises covering all major muscle groups across machine /
free-weight / bodyweight, shipped as a **static JSON file in the repo** and loaded
into IndexedDB on first run. This is a one-time content task, not AI.

> **Important — verify video URLs.** An AI may draft the exercise list and
> metadata, but every `formVideoUrl` must be a **real, manually-verified link**.
> LLMs routinely generate plausible-looking YouTube URLs that are dead or point to
> the wrong video. Treat URL collection as a human-checked step, not generated
> content.

---

## 4. "What should I train today?" — the balance engine

Pure, deterministic. Inputs: Tier B rolling log + the user's focus selection.

Algorithm:
1. Compute **per-muscle weekly set volume** from the last 7 days.
2. Compute **hours since each muscle was last trained**.
3. Compare weekly volume against a target band (default 10–20 sets/muscle/week,
   configurable).
4. **Recommend** the muscles that are (a) most under-target and (b) recovered
   (>~48h since last trained). **Suppress** muscles trained <48h ago (recovery).
5. Always respect the user's manual focus (body-map selection) as an override.

Output: a ranked list of recommended muscle groups + a reason string
("Back: not trained in 8 days"). This is what pre-highlights the body map.

> Gentle balancing for this user specifically: their routine is arms/abs-heavy and
> skips legs, back, and pushing. The engine will surface those as recommendations
> over time — *suggested, never forced.*

---

## 5. Body map (muscle picker)

Two SVG silhouettes (front + back), like the diagrams on gym equipment. Each
muscle group is a tappable region.

- Tap a region → toggle it into today's focus.
- Recommended groups (from §4) are **pre-highlighted** with a subtle accent + the
  reason on tap.
- Recently-trained groups show a "recovering" state (greyed, with hours-ago).
- Selection writes to the session generator; nothing here computes load.

Implementation note: hand-authored SVG with `<path>` per muscle and an
`onClick`/`aria-label` each. Keep it one component, mobile-first, ~front/back
toggle. Accessibility: every region needs a label and keyboard focus.

---

## 6. Session generation

Input: focus muscles (from body map or balance engine), context (gym/home/hybrid),
equipment available, injuries (filter out contraindicated exercises), time budget.

Structure mirrors the user's real flow so it feels familiar from day one:

```
Warmup block      -> cardio / mobility (configurable, e.g. 10–15 min)
Main blocks       -> one per focus muscle: pick exercises by pattern + equipment
Core block        -> e.g. reverse crunches + abs (machine or video_follow)
Cooldown block    -> stretch / walk
```

Exercise selection per block:
1. Filter library by focus muscle, available equipment, modality allowed by
   context, and injury constraints.
2. Prefer a **stable compound anchor** the user already has history on (so
   progression continues) + **rotate accessories** for variety (see §8).
3. Pull target sets/reps/load for each from Tier A `ExerciseState` (or sensible
   defaults if new). New exercises start conservative and explicitly flagged
   "new — find a comfortable weight."

---

## 7. Load & rep progression (autoregulation)

Deterministic. **No AI.** Combines double-progression with the 3-button feedback.

Per exercise, define `repRange = [low, high]`. Next session's prescription:

```
prevLoad   = state.lastLoadKg
hitTop     = every set last time reached `high`
feedback   = state.lastFeedback
increment  = isUpperBody ? 2.5kg : 5kg     // smallest practical plate jump

if feedback == 'too_easy'  OR (feedback == 'just_right' AND hitTop):
    nextLoad = prevLoad + increment        // progress
elif feedback == 'just_right':
    nextLoad = prevLoad                     // repeat, aim for more reps
elif feedback == 'too_heavy':
    nextLoad = round(prevLoad * 0.92)       // back off ~8%
```

Also maintain `estimated1RM = load * (1 + reps/30)` (Epley) for a progress chart.
The 3-button feedback is a lightweight RPE proxy — far less friction than asking
for RPE numbers, which suits "I just want to be told what to do."

Edge cases to handle: first time doing an exercise (no state → default + "feel it
out"), returning after a long layoff (>2–3 weeks → suggest a slight deduction),
and the global deload flag from the wellbeing loop (caps load + drops a set).

---

## 8. Variety without wrecking progression

The core tension: **progression needs consistency, variety needs change.** Resolve
it by treating exercises in two roles:

- **Anchors** (the main compound per pattern): kept stable for weeks so load can
  climb predictably. Progression lives here.
- **Accessories** (isolation/secondary): rotated every `N` sessions
  (`state.sessionsLogged`, default ~6–8) to a same-muscle, same-pattern
  alternative from the library. Variety lives here.

When rotating, carry over an *estimated* starting load from the old variation's
e1RM so the new exercise doesn't start from zero. Surface it as a suggestion:
"You've done cable curls 8 times — try incline DB curls for a new stimulus?" with
accept/keep buttons. (Phrasing can be AI-generated later; the *decision* is rules.)

---

## 9. Guided session flow (the screen the user actually uses)

A full-screen, step-by-step runner. One exercise at a time:

```
┌─────────────────────────────────────┐
│  Block 2 of 5 · Arms                 │
│  Incline Dumbbell Curl               │
│  Target: 3 × 8–12  @  12.5 kg        │   <- from ExerciseState
│  [ ▶ How to do it ]  (form video)    │   <- formVideoUrl
│                                      │
│  Set 1:  [reps] [kg]  ✓              │   <- log actuals
│  Set 2:  [reps] [kg]                 │
│  Set 3:  [reps] [kg]                 │
│  ⏱ rest 90s                          │
│                                      │
│  How did that feel?                  │
│  [ Too heavy ] [ Just right ] [ Too easy ]   <- writes lastFeedback
└─────────────────────────────────────┘
```

- **Form video** is inline/expandable per exercise (the "show me how" need).
- **Logging** captures actual reps + weight → updates Tier A on completion.
- **Feedback buttons** at the end of each exercise set next session's load (§7).
- **Rest timer** between sets.
- For `video_follow` exercises (home abs, etc.), the step *is* an embedded video
  with a simple "done" instead of set logging.

---

## 10. Gym / Home / Hybrid

A per-session **context switch**:

- **Gym** → machines/free weights, form videos for technique.
- **Home** → bodyweight + `video_follow` exercises; gym picks auto-substituted via
  `homeAlternativeId`.
- **Hybrid** → choose context per block. This matches the user's actual pattern
  exactly: machine arms at the gym + an abs *video* at the end. The session can be
  half equipment-guided, half video-guided.

Equipment availability is a saved profile setting per location, so "Home" knows
whether they have dumbbells, bands, nothing, etc.

---

## 11. Where (optional) AI helps — all model-agnostic, none load-bearing

- Phrasing variety/rotation suggestions in natural language.
- Ranking/selecting form & follow-along videos for an exercise (or just store a
  curated `formVideoUrl` and skip AI).
- A short "why this session" summary.

The balance engine, session generator, and progression math are **all
deterministic** and run with zero keys. AI only ever decorates.

---

## 12. Build order for this module

1. Exercise library JSON (~60–100 seed exercises) + `ExerciseState` store.
2. Progression math (§7) + unit tests — this is core IP, test it hard.
3. Guided session runner (§9) with manual exercise selection + set logging +
   feedback. *This alone is usable.*
4. Balance engine (§4) + body map (§5) to auto-recommend focus.
5. Variety/rotation (§8).
6. Gym/home/hybrid contexts + video integration (§10).
7. Optional AI decorations (§11).
