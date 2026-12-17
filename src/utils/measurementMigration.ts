import { EmomInterval, Exercise, LadderType, Workout } from '../types';
import { isMeasurement, legacyMeasurement } from './measurement';

export const usesSharedLadder = (type: LadderType): boolean =>
  type === 'christmas' || type === 'ascending' || type === 'descending'
  || type === 'pyramid' || type === 'reversepyramid';

// The typed measurement marks canonical amounts. Legacy values use their saved unit.
export function hydrateExercise(raw: unknown, sharedLadder = false, buyInOut = false): Exercise {
  if (!raw || typeof raw !== 'object' || !('name' in raw) || typeof raw.name !== 'string'
    || !('position' in raw) || typeof raw.position !== 'number') {
    throw new Error('Invalid exercise');
  }

  const {
    measurement: stored, unit, fixedReps, repsPerRound, startingReps, partialReps, stepSize, ...fields
  } = raw as Exercise & Record<string, unknown>;
  if (isMeasurement(stored)) return { ...fields, measurement: stored, stepSize };

  const measurement = legacyMeasurement(unit);
  const scale = measurement.type === 'distance' && measurement.displayUnit === 'km' ? 1000 : 1;
  const amount = (value: unknown) =>
    typeof value === 'number' && Number.isFinite(value) ? Math.round(value * scale) : undefined;

  const sharedDistance = sharedLadder && measurement.type === 'distance';
  const savedAmount = amount(repsPerRound);
  return {
    ...fields,
    measurement,
    fixedAmount: amount(fixedReps),
    amountPerRound: sharedDistance ? scale : buyInOut ? savedAmount || scale : savedAmount,
    distanceMode: sharedDistance ? 'ladder' : undefined,
    startingAmount: amount(startingReps),
    partialAmount: amount(partialReps),
    stepSize: amount(stepSize),
  };
}

export function hydrateLegacyAmrapRounds(workout: Workout): void {
  const last = workout.rounds.at(-1);
  if (workout.ladderType !== 'amrap' || workout.status !== 'completed' || !last
    || workout.rounds.some(round => round.kind !== undefined)
    || last.roundNumber !== workout.currentRoundIndex + 1
    || last.roundNumber >= workout.maxRounds) return;

  // The old timeout path saved a timed segment immediately before the session ended.
  const endGap = (workout.endTime?.getTime() ?? 0) - (last.endTime?.getTime() ?? 0);
  const timedOutInRound = Boolean(workout.timeCap && workout.totalTime >= workout.timeCap
    && workout.endTime && last.endTime && endGap >= 0 && endGap <= 1000);
  if (timedOutInRound || workout.exercises.some(exercise => exercise.partialAmount !== undefined)) {
    workout.rounds = [...workout.rounds.slice(0, -1), { ...last, kind: 'partial' }];
  }
}

export function hydrateExerciseFields(record: {
  ladderType?: LadderType;
  exercises?: unknown[];
  buyInOutExercise?: unknown;
  emomIntervals?: EmomInterval[];
}) {
  const shared = usesSharedLadder(record.ladderType ?? 'christmas');
  const emomIntervals = record.emomIntervals?.map(interval => ({
    ...interval,
    exercises: interval.exercises.map(exercise => hydrateExercise(exercise)),
  }));
  return {
    exercises: emomIntervals && record.ladderType === 'emom'
      ? emomIntervals.flatMap(interval => interval.exercises)
      : (record.exercises ?? []).map(exercise => hydrateExercise(exercise, shared)),
    buyInOutExercise: record.buyInOutExercise == null ? undefined : hydrateExercise(record.buyInOutExercise, false, true),
    emomIntervals,
  };
}
