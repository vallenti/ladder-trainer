import { SETUP_CATALOG } from "./benchmarks/setup";
import { Exercise, Template } from '../types';
import { GIRLS_CATALOG } from './benchmarks/girls';
import { HEROES_CATALOG } from './benchmarks/heroes';
import { LONG_HERO_CATALOG } from './benchmarks/longHeroes';
import { TESTS_CATALOG } from './benchmarks/tests';

/**
 * Predefined benchmark workouts that come with the app.
 * These serve as examples of different workout types and capabilities.
 * Users can modify or delete these, and restore them using the restore feature.
 */

// Frozen in original order for compatibility with benchmark_0 through benchmark_13.
const ORIGINAL_WORKOUTS: Omit<Template, 'id' | 'createdAt' | 'isBenchmark' | 'source'>[] = [
  // ============ DESCENDING LADDER ============
  {
    name: 'Fran',
    ladderType: 'descending',
    exercises: [
      {
        position: 1,
        name: 'Thrusters',
        measurement: { type: 'reps' },
      },
      {
        position: 2,
        name: 'Pull-ups',
        measurement: { type: 'reps' },
      },
    ],
    restPeriodSeconds: 0,
    maxRounds: 3,
    startingReps: 21,
    stepSize: 6, // 21 -> 15 -> 9 (decrease by 6 each round)
  },
  
  // ============ CHRISTMAS LADDER ============
  {
    name: '12 Days',
    ladderType: 'christmas',
    exercises: [
      {
        position: 1,
        name: 'Burpees',
        measurement: { type: 'reps' },
      },
      {
        position: 2,
        name: 'Box Jumps',
        measurement: { type: 'reps' },
      },
      {
        position: 3,
        name: 'Kettlebell Swings',
        measurement: { type: 'reps' },
      },
      {
        position: 4,
        name: 'Wall Balls',
        measurement: { type: 'reps' },
      },
      {
        position: 5,
        name: 'Double Unders',
        measurement: { type: 'reps' },
      },
      {
        position: 6,
        name: 'Pull-ups',
        measurement: { type: 'reps' },
      },
      {
        position: 7,
        name: 'Push-ups',
        measurement: { type: 'reps' },
      },
      {
        position: 8,
        name: 'Sit-ups',
        measurement: { type: 'reps' },
      },
      {
        position: 9,
        name: 'Air Squats',
        measurement: { type: 'reps' },
      },
      {
        position: 10,
        name: 'Lunges',
        measurement: { type: 'reps' },
      },
      {
        position: 11,
        name: 'Mountain Climbers',
        measurement: { type: 'reps' },
      },
      {
        position: 12,
        name: 'Jumping Jacks',
        measurement: { type: 'reps' },
      },
    ],
    restPeriodSeconds: 0,
    maxRounds: 12,
  },
  {
    name: 'Christmas Sprint',
    ladderType: 'christmas',
    exercises: [
      {
        position: 1,
        name: 'Burpees',
        measurement: { type: 'reps' },
      },
      {
        position: 2,
        name: 'Thrusters',
        measurement: { type: 'reps' },
      },
      {
        position: 3,
        name: 'Pull-ups',
        measurement: { type: 'reps' },
      },
      {
        position: 4,
        name: 'Box Jumps',
        measurement: { type: 'reps' },
      },
      {
        position: 5,
        name: 'Kettlebell Swings',
        measurement: { type: 'reps' },
      },
    ],
    restPeriodSeconds: 0,
    maxRounds: 5,
    hasBuyInOut: true,
    buyInOutExercise: {
      position: 0,
      name: 'Run',
      measurement: { type: 'distance', displayUnit: 'm' },
      amountPerRound: 400,
    },
    buyInOutRestSeconds: 60,
  },

  // ============ ASCENDING LADDER ============
  {
    name: 'Build Up',
    ladderType: 'ascending',
    exercises: [
      {
        position: 1,
        name: 'Double Unders',
        measurement: { type: 'reps' },
      },
    ],
    restPeriodSeconds: 30,
    maxRounds: 10,
    startingReps: 10,
    stepSize: 10, // 10, 20, 30, 40, 50...
  },
  {
    name: 'Row & Jump',
    ladderType: 'ascending',
    exercises: [
      {
        position: 1,
        name: 'Wall Balls',
        measurement: { type: 'reps' },
      },
      {
        position: 2,
        name: 'Box Jumps',
        measurement: { type: 'reps' },
      },
    ],
    restPeriodSeconds: 45,
    maxRounds: 8,
    startingReps: 5,
    stepSize: 5, // 5, 10, 15, 20...
    hasBuyInOut: true,
    buyInOutExercise: {
      position: 0,
      name: 'Row',
      measurement: { type: 'distance', displayUnit: 'm' },
      amountPerRound: 500,
    },
    buyInOutRestSeconds: 90,
  },

  // ============ PYRAMID LADDER ============
  {
    name: 'The Peak',
    ladderType: 'pyramid',
    exercises: [
      {
        position: 1,
        name: 'Pull-ups',
        measurement: { type: 'reps' },
      },
    ],
    restPeriodSeconds: 30,
    maxRounds: 9,
    startingReps: 1,
    stepSize: 1, // 1, 2, 3, 4, 5, 4, 3, 2, 1
  },
  {
    name: 'Pyramid Power',
    ladderType: 'pyramid',
    exercises: [
      {
        position: 1,
        name: 'Air Squats',
        measurement: { type: 'reps' },
      },
      {
        position: 2,
        name: 'Push-ups',
        measurement: { type: 'reps' },
      },
    ],
    restPeriodSeconds: 20,
    maxRounds: 7,
    startingReps: 2,
    stepSize: 2, // 2, 4, 6, 8, 6, 4, 2
    hasBuyInOut: true,
    buyInOutExercise: {
      position: 0,
      name: 'Sit-ups',
      measurement: { type: 'reps' },
    },
    buyInOutRestSeconds: 30,
  },

  // ============ FLEXIBLE LADDER ============
  {
    name: 'Mixed Signals',
    ladderType: 'flexible',
    exercises: [
      {
        position: 1,
        name: 'Burpees',
        measurement: { type: 'reps' },
        direction: 'ascending',
        startingAmount: 5,
        stepSize: 5, // 5, 10, 15, 20, 25
      },
      {
        position: 2,
        name: 'Pull-ups',
        measurement: { type: 'reps' },
        direction: 'descending',
        startingAmount: 20,
        stepSize: 4, // 20, 16, 12, 8, 4
      },
      {
        position: 3,
        name: 'Box Jumps',
        measurement: { type: 'reps' },
        direction: 'constant',
        startingAmount: 15,
        stepSize: 0, // 15, 15, 15, 15, 15
      },
    ],
    restPeriodSeconds: 60,
    maxRounds: 5,
  },

  // ============ CHIPPER ============
  {
    name: 'The Grinder',
    ladderType: 'chipper',
    exercises: [
      {
        position: 1,
        name: 'Burpees',
        measurement: { type: 'reps' },
        fixedAmount: 50,
      },
      {
        position: 2,
        name: 'Wall Balls',
        measurement: { type: 'reps' },
        fixedAmount: 40,
      },
      {
        position: 3,
        name: 'Box Jumps',
        measurement: { type: 'reps' },
        fixedAmount: 30,
      },
      {
        position: 4,
        name: 'Pull-ups',
        measurement: { type: 'reps' },
        fixedAmount: 20,
      },
      {
        position: 5,
        name: 'Thrusters',
        measurement: { type: 'reps' },
        fixedAmount: 10,
      },
    ],
    restPeriodSeconds: 0,
    maxRounds: 5,
  },
  {
    name: 'Row & Chipper',
    ladderType: 'chipper',
    exercises: [
      {
        position: 1,
        name: 'Double Unders',
        measurement: { type: 'reps' },
        fixedAmount: 100,
      },
      {
        position: 2,
        name: 'Kettlebell Swings',
        measurement: { type: 'reps' },
        fixedAmount: 75,
      },
      {
        position: 3,
        name: 'Push-ups',
        measurement: { type: 'reps' },
        fixedAmount: 50,
      },
      {
        position: 4,
        name: 'Sit-ups',
        measurement: { type: 'reps' },
        fixedAmount: 25,
      },
    ],
    restPeriodSeconds: 0,
    maxRounds: 4,
    hasBuyInOut: true,
    buyInOutExercise: {
      position: 0,
      name: 'Row',
      measurement: { type: 'calories' },
    },
    buyInOutRestSeconds: 120,
  },

  // ============ AMRAP ============
  {
    name: 'Cindy',
    ladderType: 'amrap',
    exercises: [
      {
        position: 1,
        name: 'Pull-ups',
        measurement: { type: 'reps' },
        startingAmount: 5,
      },
      {
        position: 2,
        name: 'Push-ups',
        measurement: { type: 'reps' },
        startingAmount: 10,
      },
      {
        position: 3,
        name: 'Air Squats',
        measurement: { type: 'reps' },
        startingAmount: 15,
      },
    ],
    restPeriodSeconds: 0,
    maxRounds: 999,
    timeCap: 1200, // 20 minutes
  },
  {
    name: 'AMRAP Challenge',
    ladderType: 'amrap',
    exercises: [
      {
        position: 1,
        name: 'Burpees',
        measurement: { type: 'reps' },
        startingAmount: 10,
      },
      {
        position: 2,
        name: 'Wall Balls',
        measurement: { type: 'reps' },
        startingAmount: 15,
      },
      {
        position: 3,
        name: 'Box Jumps',
        measurement: { type: 'reps' },
        startingAmount: 12,
      },
    ],
    restPeriodSeconds: 0,
    maxRounds: 999,
    timeCap: 900, // 15 minutes
    hasBuyInOut: true,
    buyInOutExercise: {
      position: 0,
      name: 'Run',
      measurement: { type: 'distance', displayUnit: 'm' },
      amountPerRound: 400,
    },
    buyInOutRestSeconds: 90,
  },

  // ============ FOR REPS ============
  {
    name: 'The Repeater',
    ladderType: 'forreps',
    exercises: [
      {
        position: 1,
        name: 'Kettlebell Swings',
        measurement: { type: 'reps' },
        amountPerRound: 15,
      },
      {
        position: 2,
        name: 'Box Jumps',
        measurement: { type: 'reps' },
        amountPerRound: 12,
      },
      {
        position: 3,
        name: 'Thrusters',
        measurement: { type: 'reps' },
        amountPerRound: 9,
      },
    ],
    restPeriodSeconds: 90,
    maxRounds: 5,
  },
  {
    name: 'Row & Repeat',
    ladderType: 'forreps',
    exercises: [
      {
        position: 1,
        name: 'Burpees',
        measurement: { type: 'reps' },
        amountPerRound: 20,
      },
      {
        position: 2,
        name: 'Pull-ups',
        measurement: { type: 'reps' },
        amountPerRound: 15,
      },
      {
        position: 3,
        name: 'Wall Balls',
        measurement: { type: 'reps' },
        amountPerRound: 10,
      },
    ],
    restPeriodSeconds: 120,
    maxRounds: 4,
    hasBuyInOut: true,
    buyInOutExercise: {
      position: 0,
      name: 'Row',
      measurement: { type: 'distance', displayUnit: 'm' },
      amountPerRound: 500,
    },
    buyInOutRestSeconds: 60,
  },
];

/**
 * Prefix used to identify benchmark workout IDs.
 * Original numeric IDs and permanent catalog keys share this prefix.
 */
export const BENCHMARK_ID_PREFIX = 'benchmark_';

/**
 * Storage key for tracking if benchmarks have been initialized
 */
export const BENCHMARKS_INITIALIZED_KEY = '@benchmarks_initialized';
export const BENCHMARK_REVISION_KEY = '@benchmark_catalog_revision';

// Each release adds a new batch. Keep previous membership fixed so an upgrade
// never interprets a previously deleted workout as a new offering.
const releases = [
  ORIGINAL_WORKOUTS.map((workout, index) => ({ ...workout, id: BENCHMARK_ID_PREFIX + index })),
  [...GIRLS_CATALOG, ...HEROES_CATALOG, ...TESTS_CATALOG].map(({ key, name, schedule }) => ({
    ...schedule, name, id: BENCHMARK_ID_PREFIX + 'cf_' + key,
  })),
  LONG_HERO_CATALOG.map(({ key, name, schedule }) => ({
    ...schedule, name, id: BENCHMARK_ID_PREFIX + 'cf_' + key,
  })),
  SETUP_CATALOG.map(({ key, name, schedule }) => ({
    ...schedule, name, id: BENCHMARK_ID_PREFIX + 'cf_' + key,
  })),
  [], // Revision 5 upgrades existing bodyweight prescriptions without adding IDs.
];
export const BENCHMARK_REVISION = releases.length;
export const BENCHMARK_WORKOUTS = releases.flat();

/**
 * Check if a workout ID indicates it's a benchmark workout
 */
export const isBenchmarkWorkout = (id: string): boolean => {
  return id.startsWith(BENCHMARK_ID_PREFIX);
};

const copyExercise = (ex: Exercise): Exercise => ({
  ...ex, measurement: { ...ex.measurement }, load: ex.load && { ...ex.load },
});

/** Generate independent template values so edits never change restore defaults. */
export const generateBenchmarkWorkouts = (afterRevision = 0): Template[] => {
  const now = new Date();
  return releases.slice(afterRevision).flat().map(workout => ({
    ...workout,
    ...('variants' in workout && workout.variants ? { variants: workout.variants.map(({ label, schedule }) => ({
      label, schedule: { ...schedule, exercises: schedule.exercises.map(copyExercise),
        buyInOutExercise: schedule.buyInOutExercise && copyExercise(schedule.buyInOutExercise) },
    })) } : {}),
    exercises: workout.exercises.map(copyExercise),
    buyInOutExercise: workout.buyInOutExercise && copyExercise(workout.buyInOutExercise),
    isBenchmark: true,
    source: 'built-in',
    createdAt: new Date(now),
  }));
};
