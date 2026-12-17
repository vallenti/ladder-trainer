# LadFit AI Context

This is the entry point for coding agents. It describes the repository as implemented, not an aspirational architecture.

## Product and runtime

LadFit is an offline-first Expo 58 / React Native 0.88 application for creating, running, recording, and sharing functional-fitness workouts. It has no backend, accounts, synchronization, analytics, or network requirement. Device data is JSON in AsyncStorage and application state is held in six Zustand stores.

The supported user journey is:

`template list -> create/edit or details -> countdown -> active workout -> optional rest -> completion -> logbook`

Read in this order before changing code:

1. `ai/architecture-summary.md`
2. `docs/business-rules.md`
3. `ai/feature-index.md`
4. The affected types, store, screen, and utility
5. `ai/development-workflow.md`

## Vocabulary

- **Template**: reusable workout definition (`Template`).
- **Workout/session**: a snapshot created from a template when countdown begins (`Workout`).
- **Round**: a timed segment stored in `Workout.rounds`.
- **Exercise catalog item**: an autocomplete suggestion; it is not referenced by ID from template exercises.
- **Benchmark**: a seeded template whose ID starts with `benchmark_`; it is not a separate entity type.
- **Ladder type**: the persisted lowercase discriminator in `LadderType`.

Use these exact terms in types and documentation. UI labels may use “For Reps”, “AMRAP”, and “Workout History”.

## Non-negotiable invariants

- `Exercise.position` is contiguous and one-based. Reindex after deletion or reordering.
- `Workout.currentRoundIndex` is zero-based; strategy `roundNumber` and `Round.roundNumber` are one-based.
- Starting a session snapshots template values. Later template edits must not change history.
- Persisted dates must be rehydrated after `JSON.parse`.
- Existing AsyncStorage key strings are compatibility contracts; do not rename them without a copy-and-verify migration.
- Ladder calculations belong in `src/utils/ladderStrategies.ts`. Use the strategy for previews and execution, and the shared result calculation for completion, history, and sharing.
- Chipper persists `maxRounds = exercises.length`. AMRAP persists `maxRounds = 999` and terminates by `timeCap`.
- New templates offer buy-in/out for `amrap`, `chipper`, and `forreps`. Editing a legacy template preserves existing buy-in/out.

## Source-of-truth map

| Concern | Authoritative code |
|---|---|
| Domain shapes | `src/types/index.ts` |
| Route names/params | `src/types/navigation.ts` and `src/navigation/` |
| Workout validation/defaulting | `CreateEditWorkoutScreen.tsx`, `ladderDefaults.ts` |
| Prescribed exercise amounts | `src/utils/ladderStrategies.ts` |
| Session transitions/timing | `activeWorkoutStore.ts`, `ActiveWorkoutScreen.tsx`, `RestScreen.tsx` |
| Template/history serialization | `storage.ts`, workout/history stores |
| Paused session serialization | `activeWorkoutStore.ts` |
| Exercise catalog serialization | `exerciseStore.ts` |
| Theme serialization | `themeStore.ts` |
| Startup hydration | `App.tsx`, `WorkoutListScreen.tsx` |
| Results and sharing | `workoutAmounts.ts`, `WorkoutCompleteScreen.tsx`, `LogBookScreen.tsx`, `shareUtils.ts` |

## Persistence ownership

Do not assume every key is wrapped by `storage.ts`.

| Key | Owner |
|---|---|
| `@workouts` | `storage.ts` via `workoutStore.ts` |
| `@workout_bodyweight`, `@preferred_weight_unit` | `settingsStore.ts` |
| `@workout_history` | `storage.ts` via `workoutHistoryStore.ts` |
| `@benchmarks_initialized`, `@benchmark_catalog_revision` | `storage.ts` |
| `@exercise_catalog`, `@exercises_initialized` | `exerciseStore.ts` |
| `@ladder_trainer_theme_mode` | `themeStore.ts` |
| `@ladder_trainer_paused_workout` | `activeWorkoutStore.ts` |

New persistence should have one named owner and typed load/save boundaries. Validate unknown parsed data before trusting it. Preserve old records by supplying defaults during hydration.

## Adding or changing a feature

Trace the full vertical slice: persisted type -> hydration/migration -> store action -> strategy/business utility -> UI input and display -> route contract -> history/share output -> tests and docs. A new `Template` field generally also needs a `Workout` snapshot field and paused/history hydration behavior.

A new ladder type requires at least:

1. `LadderType`, field semantics, and defaults.
2. A strategy and factory case.
3. Create/edit selection, input component, validation, serialization, and reset logic.
4. Details preview, workout card label, active execution/termination behavior.
5. Completion, logbook, text share, and image share display.
6. Benchmark data if applicable and strategy/lifecycle tests.
7. Updates to `docs/business-rules.md` and `ai/feature-index.md`.

## Validation baseline

Run `npm run typecheck` and `npm test -- --ci`. The repository now has executable strategy, calculation, and persistence hydration tests. Expo smoke testing should additionally cover creation, start, background/pause/restore, completion, history, and sharing as applicable.

## Known implementation hazards

- `App.tsx` navigation ref remains typed as `any` even though paused restore now supplies the required `workoutId`.
- Buy-in/out timing is represented by ordinary `Round` entries, so consumers slice the first/last round heuristically.
- Strategy defaults use `||`; a persisted zero is treated as missing in several calculations.
- Flexible descending total calculation can disagree with per-round clamping after values reach zero.
- `calculateTotalReps` in `calculations.ts` assumes a full 12-round Christmas workout and is not a general total calculator.
- Store persistence helpers often swallow write failures, so UI state may appear successful without durable storage.
- `searchExercises()` sorts the Zustand array in place when the query is empty.
- Dead scaffold/domain types and unused dependencies remain; see `ai/project-memory.md`.

Do not silently “fix” these while implementing unrelated work. Account for them, add regression coverage, and scope a fix explicitly.
