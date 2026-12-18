# Business Rules

This document records behavior enforced by the current application. “Required” means the create/edit UI or runtime enforces it; architectural recommendations are kept elsewhere.

## Entities and identity

- A `Template` is a reusable definition. New IDs are `Date.now().toString()` and `createdAt` is set at creation.
- A `Workout` is a session snapshot with its own timestamp ID. New sessions retain the source `templateId` for comparisons. Results always use the snapshot.
- A `Round` records one timed segment with one-based `roundNumber`, dates, and duration seconds.
- Template exercises are embedded values. The catalog supplies suggestions only and is updated automatically when a saved exercise name is new (case-insensitive).
- Template and session names are snapshots; renaming or deleting a template does not alter history.

## Common template validation

- Name is trimmed, required, and at most 100 characters.
- At least one named exercise is required. Chipper and For Reps accept up to 40 entries. Other ladders retain their 12-entry limits.
- The workout editor supports reordering and duplicating entries in the main sequence. A duplicate inherits the source prescription and is inserted immediately after it, subject to the same limit as adding an entry. EMOM moves and copies whole intervals. In a Christmas ladder, the new position determines when the exercise first appears and its ladder count.
- Positions are contiguous integers starting at one.
- Optional regular rest must be a positive integer; disabled rest persists as zero.
- Reps, distance, calories, seconds, and custom units are supported. Distance is stored in whole meters and displayed in meters or kilometers. Kilometers accept up to three decimal places and either decimal separator.
- Unit changes between m and km preserve the physical distance. Distance and external load are independent. Results multiply load by completed reps for repetition exercises and show the prescribed load alongside other measurements.
- Shared ladders default new distance exercises to a fixed target in every round where the exercise appears. Follow ladder multiplies the base distance by the ladder count. Legacy shared distance ladders keep their original count and unit.
- There is no uniqueness requirement for template names or exercise names within a template.

## Ladder rules

### Christmas

Round N performs positions N down to 1. The ladder count for each exercise equals its position. Maximum rounds is 12 and the template must contain at least as many exercises as rounds.

### Ascending

Every round contains every exercise. The ladder count is `startingReps + (round - 1) * stepSize`. The editor requires a positive starting count, step and round count.

### Descending

Every round contains every exercise. Reps are `startingReps - (round - 1) * stepSize`. The editor requires a positive starting count, step and round count. Exercises that follow the ladder must stay positive through the last round.

### Pyramid

Every round contains every exercise. With total R, peak index is `ceil(R/2)`; the ladder count rises by step and then falls. Even round counts repeat the peak. Global starting reps is not used.

### Reverse Pyramid

Every round contains every exercise. With total R, bottom index is `ceil(R/2)`; the ladder count falls by step and then rises. Even round counts repeat the bottom. Global starting reps is not used.

### Flexible

Every exercise has `ascending`, `descending`, or `constant`, a positive starting or fixed amount, and a positive step for non-constant directions. Runtime descending reps clamp to zero. The create form attempts to ensure configurations cover `maxRounds`, but its ascending “calculated rounds” validation is based on the round count as though it were a target rep value; treat changes here as bug-sensitive.

### Chipper

Each exercise is one round in position order with positive `fixedAmount`. On save, `maxRounds` is overwritten with the exercise count.

### AMRAP

Every round contains all exercises. Each exercise has positive `startingAmount` and `stepSize >= 0`; zero means fixed. `timeCap` must exceed zero seconds. `maxRounds` persists as 999 solely as an internal “unlimited” sentinel. On timeout, the in-progress main round is timed as partial. If a buy-out is configured, it follows the main round. The completion screen accepts amounts up to each exercise’s target for the partial round and stores them as `partialAmount`.

### For Reps

Every round contains all exercises with positive per-exercise `amountPerRound`. `maxRounds` is positive and ends the workout.

### EMOM

EMOM uses one shared interval duration from 15 to 900 seconds in 15-second increments. An ordered sequence contains 1 to 12 work or rest intervals and must include at least one work interval. V1 work intervals contain exactly one fixed prescription; rest intervals contain none. The user selects 1 to 99 complete cycles, `maxRounds` is derived as sequence length times cycles, and partial cycles are not allowed. The active workout advances from timestamps without manual completion controls. Explicit pause freezes the schedule; backgrounding checkpoints but does not pause it. One haptic fires at an observed interval boundary while the active screen is running. EMOM has neither regular round rest nor buy-in/out.

## Buy-in/out and rest

- New templates support buy-in/out in AMRAP, Chipper, and For Reps. Editing an existing template preserves its configured buy-in/out.
- One embedded exercise definition is used for both buy-in and buy-out; its amount comes from `amountPerRound`. Older data without an amount preserves the previous fallback of one displayed unit.
- An optional positive `buyInOutRestSeconds` is used after buy-in and before buy-out.
- Completion flags are stored on the session.
- `Round.kind` identifies buy-in, buy-out, and partial AMRAP segments. Main rounds alone count toward main exercise totals.
- Regular `restPeriodSeconds` occurs between main rounds when nonzero; the rest screen can be skipped and supports pause/discard.

## Session lifecycle and timing

- Countdown looks up a template and calls `startWorkout`, creating a snapshot and setting round index zero.
- Completing a segment appends a round and clears `currentRoundStartTime`; advancing increments the zero-based index and starts a new timer.
- Non-AMRAP sessions terminate after configured work. AMRAP terminates at the time cap.
- App backgrounding calls `pauseWorkout` when a session is active and not already paused.
- A paused snapshot is restored on launch. Mute is not restored; timer focus mode is.
- Resume adds wall-clock pause duration to `totalPausedTime`.
- Completion keeps `totalTime` for compatibility and saves `sessionSeconds` for display and calculations. The workout clock includes actual rest and excludes explicit pauses, including rest pauses. EMOM uses the scheduled length and plain AMRAP stops at its cap. Legacy displays fall back to `totalTime`.
- Stop/discard removes paused state and does not add history.

## Workout list search

- My Workouts and Benchmarks search the current tab by workout name. Matches are case-insensitive substrings, and leading and trailing spaces in the query are ignored.
- All matching workouts are shown in the existing list order, including workouts with duplicate names. Numeric input is matched as text in the workout name.
- The query remains active when switching tabs or collapsing the search bar. Clearing it restores the full list for the current tab. The query is held in screen state.

## History and sharing

- Settings stores optional bodyweight, gender (Male or Female), height (0.1–300 cm, one decimal place) and age (13–120 whole years) on this device. Neither gender is selected by default. Tap the selected option again to clear it. Age is updated manually. Blanking a field and saving removes that field. Only bodyweight affects setup. Setup edits apply to that session unless explicitly saved. Clearing profile data leaves recorded lifting loads intact.
- Personal totals include rep entries only. Lifting volume is the sum of recorded kg per rep times reps. Use the preferred unit for display. Reps/min requires a rep-only session, a reliable clock and confirmed partial amounts. Shared scores and EMOM prescriptions do not establish personal output.
- An optional whole-session effort rating from 0 to 10 can be entered, edited or cleared on completion and in expanded history. Training load is the rating times clock minutes, rounded once. Zero is a rating. Missing ratings and missing clock values produce no training load.
- Compare against the most recent earlier eligible solo attempt with matching template ID, variant, movement sequence, numeric loads and schedule. Fixed work compares completion time. Rep-only AMRAPs without bookends compare confirmed reps at the same cap. Unconfirmed partial rounds are provisional. History filters never change the comparison.
- Text and image sharing exclude profile values, effort, training load and comparisons. Existing exercise loads remain visible.

- Only completed workouts are added by the active store.
- New history entries are prepended. Delete is permanent after confirmation.
- Logbook search is case-insensitive by template name; an eight-digit `YYYYMMDD` query is interpreted as a local date. A date picker provides a second same-day filter.
- Completion, Logbook, and both share formats use the same result calculation. EMOM totals represent the prescribed amounts per completed work interval.
- Image sharing requires native sharing availability and uses an off-screen `ViewShot`. Logbook also builds a native text share message.

## Benchmark and catalog rules

- Quick start routes workouts requiring setup through Details. Percentage loads must resolve to positive actual weights. Bodyweight is remembered only on request.
- A variant replaces the full schedule. Copying saves an independent user workout. Partner and team workouts use one shared clock, manual handoffs and a group score.

- Fresh installs receive 273 built-ins. The original 14 keep their numeric IDs. The 259 additions use permanent `benchmark_cf_` keys. The 261 reviewed benchmarks include the original Fran and Cindy.
- Catalog upgrades insert missing IDs from new releases only. User edits, previous deletions, custom benchmarks and matching names are preserved. History and paused sessions are independent.
- `source` distinguishes built-ins from user templates. Legacy templates without a source fall back to the ID prefix. `isBenchmark` controls tab membership independently.
- Restore replaces built-ins, including previously deleted ones, and keeps user templates.
- Paired Rx labels list women's then men's targets. A single prescribed load uses the exercise load field. Paired targets require an entered load. Percentage targets use the optional saved bodyweight or a workout-specific entry. Only the resolved load counts toward volume.
- Catalog add is trimmed and case-insensitive duplicate-safe. Default restore regenerates defaults and retains custom entries.
- Editing or deleting catalog items never changes existing templates/history.

## Compatibility and unresolved rules

The product currently lacks explicit decisions for duplicate template names, maximum numeric inputs/time caps, whether paused time counts toward AMRAP/total time, whether history totals exclude special segments, and recovery UX for persistence failures. New features touching these areas must define acceptance criteria and tests rather than inventing a silent convention.
