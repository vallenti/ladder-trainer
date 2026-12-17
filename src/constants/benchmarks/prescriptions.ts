import type { Exercise, ExerciseMeasurement, Template } from '../../types';
import { toKg } from '../../utils/weight';

type Movement = Omit<Exercise, 'position'>;
type Target = Movement & { amount: number };
type Schedule = Omit<Template, 'name' | 'id' | 'createdAt' | 'source' | 'isBenchmark'>;

export interface CatalogEntry {
  /** Permanent, independent of display name, source URL and array order. */
  key: string;
  name: string;
  url: string;
  schedule: Schedule;
}

// A pair of published Rx options stays in the label until the athlete chooses
// a load. Only a single prescribed load belongs in recorded volume.
export function movement(name: string, pounds?: number): Movement {
  return {
    name, measurement: { type: 'reps' },
    ...(pounds === undefined ? {} : { load: { valueKg: toKg(pounds, 'lb'), displayUnit: 'lb' as const } }),
  };
}

export function target(amount: number, name: string, unit = 'reps', pounds?: number): Target {
  const measurement: ExerciseMeasurement = unit === 'm' || unit === 'km'
    ? { type: 'distance', displayUnit: unit }
    : unit === 'reps' || unit === 'calories' ? { type: unit } : { type: 'custom', unit };
  return { ...movement(name, pounds), measurement, amount };
}

type Options = { rest?: number; bookend?: Target; transitionRest?: number };

function transitions({ rest = 0, bookend, transitionRest = 0 }: Options) {
  if (!bookend) return { restPeriodSeconds: rest };
  const { amount, ...exercise } = bookend;
  return {
    restPeriodSeconds: rest, hasBuyInOut: true,
    buyInOutExercise: { ...exercise, amountPerRound: amount, position: 0 },
    buyInOutRestSeconds: transitionRest,
  };
}

export function rounds(maxRounds: number, targets: Target[], options: Options = {}): Schedule {
  return {
    ladderType: 'forreps', maxRounds, ...transitions(options),
    exercises: targets.map(({ amount, ...ex }, i) => ({ ...ex, position: i + 1, amountPerRound: amount })),
  };
}

export function chipper(targets: Target[], options: Options = {}): Schedule {
  return {
    ladderType: 'chipper', maxRounds: targets.length, ...transitions(options),
    exercises: targets.map(({ amount, ...ex }, i) => ({ ...ex, position: i + 1, fixedAmount: amount })),
  };
}

export function amrap(minutes: number, targets: Target[]): Schedule {
  return {
    ladderType: 'amrap', maxRounds: 999, timeCap: minutes * 60, restPeriodSeconds: 0,
    exercises: targets.map(({ amount, ...ex }, i) => ({
      ...ex, position: i + 1, startingAmount: amount, direction: 'constant', stepSize: 0,
    })),
  };
}

export function descending(startingReps: number, stepSize: number, maxRounds: number, moves: Movement[]): Schedule {
  return {
    ladderType: 'descending', startingReps, stepSize, maxRounds, restPeriodSeconds: 0,
    exercises: moves.map((ex, i) => ({ ...ex, position: i + 1 })),
  };
}

export function flexible(maxRounds: number, series: [Target, number][]): Schedule {
  return {
    ladderType: 'flexible', maxRounds, restPeriodSeconds: 0,
    exercises: series.map(([{ amount, ...ex }, change], i) => ({
      ...ex, position: i + 1, startingAmount: amount, stepSize: Math.abs(change),
      direction: change === 0 ? 'constant' : change > 0 ? 'ascending' : 'descending',
    })),
  };
}
