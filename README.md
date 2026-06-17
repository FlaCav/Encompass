# Encompass

One weight-loss app that doesn't lie to itself.

The problem this solves: today your calorie tracker, your AI nutrition plan, your
watch, and your workout videos each live in a different app, and each one quietly
assumes a *different* version of your goals. You answer the same intake questions
everywhere and still get conflicting targets. Encompass fixes that by having a
**single source of truth** (your `Profile`) and a **single engine** that derives
every number from it. Each tab is just a view of the same derived plan, so nothing
can drift out of sync.

---> Try it out here: https://encompass-fitness.netlify.app/ <---

## Core idea

```
            ┌─────────────┐
  inputs ──▶│ Plan engine │──▶ derived targets ──▶ tabs (views)
            └─────────────┘
                  ▲                                    │
                  └──────── feedback loop ─────────────┘
            (logs + check-ins recalibrate; no re-questionnaire)
```

- **`Profile`** — the only place your stats, goal, preferences, and trusted
  YouTube channels live.
- **`recompute(profile, events)`** — a *pure function* that turns the profile plus
  your recent data into today's targets. Deterministic, cheap, no AI in the math.
- **Tabs** — Today, Training, Nutrition, Wellbeing, Profile. They only *read*
  derived targets; they never compute their own.
- **Biometrics adapters** — Withings (direct), Terra (universal), or HealthKit
  (native only) all emit the same normalized event shape, so the engine doesn't
  care where data comes from.

See [`docs/DESIGN.md`](docs/DESIGN.md) for the full architecture and
[`docs/IMPLEMENTATION_PLAN.md`](docs/IMPLEMENTATION_PLAN.md) for the phased plan
and open questions (including where AI fits and how to stay model-agnostic).

## Status

Early scaffold. The engine, adapters, AI provider, and PWA shell are stubs with
real interfaces — enough to run and build on, not yet a finished app.

## Run it

```bash
npm install
npm run dev
```

Then open the printed local URL on your phone (same Wi-Fi) and **Add to Home
Screen** to get the app-like experience. No App Store, no Mac required.

## Why a PWA first

A Progressive Web App ships in days with no App Store and no Apple Developer
account. The one thing it cannot do is read Apple HealthKit (Apple Watch data) —
that needs a native app. But Withings (and Garmin, Fitbit, Oura, etc.) expose
cloud APIs we can read directly, so the PWA covers real hardware today. If Apple
Watch-only data ever becomes essential, the same engine ports into a thin native
shell — only the biometrics adapter changes. See the design doc for details.
