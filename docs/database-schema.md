# Persistence Schema

AsyncStorage contains JSON. Measurement entries identify their format by the presence of a valid typed measurement.

## Keys and owners

| Key | JSON value | Owner/loader |
|---|---|---|
| `@workouts` | `Template[]` | `storage.ts` / workout store |
| `@workout_history` | `Workout[]` | `storage.ts` / history store |
| `@benchmarks_initialized` | string `"true"` | `storage.ts` |
| `@benchmark_catalog_revision` | decimal string, currently `"5"` | `storage.ts` |
| `@workout_bodyweight` | Optional `{ version: 1, bodyweightKg?: number, gender?: 'Male' \| 'Female', heightCm?: number, age?: number }` | settings store |
| `@preferred_weight_unit` | `kg` or `lb` | settings store |
| `@exercise_catalog` | `ExerciseCatalogItem[]` | exercise store |
| `@exercises_initialized` | string `"true"` | exercise store |
| `@ladder_trainer_theme_mode` | `"light" | "dark"` | theme store |
| `@ladder_trainer_paused_workout` | `PausedWorkoutState` | active store |

Revision 5 converts matching bodyweight labels on built-in Justin, Miron, Ned, Sham and Zeus lifts into percentage prescriptions. It skips fixed loads, existing percentages, renamed lifts and deleted templates. Paused sessions and history are untouched.

Revision 4 adds optional template variants (named alternate schedules), participation mode, instructions, exercise bodyweightPercent and workRule. Session snapshots store the selected variant label, participation and resolved exercise loads. Older records default to solo with no variant.

The settings store also reads the original `{ bodyweight: string, unit: 'kg' | 'lb' }` format and version 1 records containing only bodyweight. Only explicit saves rewrite this key. An empty profile removes it. Weight changes during setup preserve the other fields. Workouts retain resolved loads without the profile fields. Older sessions without `templateId` or `sessionSeconds` remain readable without backfilling those fields.

An absent revision on an initialized device means revision 1. On a fresh install it means revision 0. Updates retain existing template records, append only previously unoffered batches by stable ID and verify storage before writing the revision. A retry skips IDs already present. The original Cindy template can supply AMRAP targets through its saved per-round amounts when the newer starting amount is missing.

## Persisted shapes

```ts
type LadderType =
  | 'christmas' | 'ascending' | 'descending' | 'pyramid'
  | 'flexible' | 'chipper' | 'amrap' | 'forreps' | 'emom';

type ExerciseMeasurement =
  | { type: 'reps' }
  | { type: 'distance'; displayUnit: 'm' | 'km' }
  | { type: 'calories' }
  | { type: 'seconds' }
  | { type: 'custom'; unit: string };

interface Exercise {
  position: number;
  name: string;
  measurement: ExerciseMeasurement;
  load?: ExerciseLoad;
  direction?: 'ascending' | 'descending' | 'constant';
  startingAmount?: number;
  stepSize?: number;
  fixedAmount?: number;
  partialAmount?: number;
  amountPerRound?: number;
  distanceMode?: 'fixed' | 'ladder';
}

interface EmomInterval {
  id: string;
  position: number;
  type: 'work' | 'rest';
  exercises: Exercise[];
}

interface Template {
  id: string; name: string; exercises: Exercise[];
  restPeriodSeconds: number; ladderType: LadderType; maxRounds: number;
  stepSize?: number; startingReps?: number; timeCap?: number;
  intervalSeconds?: number; emomCycles?: number; emomIntervals?: EmomInterval[];
  buyInOutExercise?: Exercise; hasBuyInOut?: boolean;
  buyInOutRestSeconds?: number; createdAt: Date;
}

interface Round {
  roundNumber: number; startTime: Date; endTime?: Date; duration: number;
  kind?: 'main' | 'buy-in' | 'buy-out' | 'partial';
}

interface Workout {
  id: string; templateName: string; exercises: Exercise[];
  templateId?: string; sessionSeconds?: number; sessionRpe?: number;
  restPeriodSeconds: number; ladderType: LadderType; maxRounds: number;
  stepSize?: number; startingReps?: number; timeCap?: number;
  intervalSeconds?: number; emomCycles?: number; emomIntervals?: EmomInterval[];
  buyInOutExercise?: Exercise; hasBuyInOut?: boolean;
  buyInOutRestSeconds?: number; buyInCompleted?: boolean; buyOutCompleted?: boolean;
  amrapTimeCapReached?: boolean;
  startTime: Date; endTime?: Date; status: 'incomplete' | 'completed';
  totalTime: number; rounds: Round[]; currentRoundIndex: number;
}
```

`ExerciseCatalogItem` is defined in `defaultExercises.ts` (not the domain types file) and contains `id`, `name`, optional `measurement`, optional `supportsLoad`, and `isCustom`. `PausedWorkoutState` is private to `activeWorkoutStore.ts` and includes the active workout plus timer/pause/focus fields.

## Serialization and hydration

Dates serialize to ISO strings. Template load rehydrates `createdAt`; history load rehydrates workout start/end and every round start/end; paused load rehydrates workout start and round/current-round dates. Adding a date anywhere requires updating all relevant loaders.

Loaders migrate legacy exercise unit strings and rep-named quantities in templates, history, paused sessions, buy-in/out exercises, and EMOM intervals. Catalog suggestions are migrated by the catalog store. A valid measurement marks canonical amounts and prevents repeated kilometers-to-meters conversion. Legacy keys remain in use. Where a legacy AMRAP record identifies its timeout segment or contains entered partial amounts, that segment is marked partial.

## Schema-change protocol

1. Decide whether the field belongs to template, session snapshot, round, paused-only, or catalog data.
2. Keep new persisted fields optional at the read boundary until old data is normalized.
3. Hydrate a deterministic default or implement an idempotent versioned migration.
4. Rehydrate nested dates and validate discriminated type-specific fields.
5. Test missing key, old record, malformed JSON, partially invalid collection, read/write failure, and repeated migration.
6. Never rename/remove a key or discriminator without copying old data and verifying the new write before cleanup.

Recommended future work is a small codec/schema layer with a `schemaVersion`, runtime validation, explicit error propagation, and fixtures for every historical version.
