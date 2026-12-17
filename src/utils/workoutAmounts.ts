import { Exercise, Round, Workout } from '../types';
import { getWorkoutStrategy } from './ladderStrategies';
import { formatAmount } from './measurement';
import { formatLoad, formatTotalLoad } from './weight';

export const buyInOutAmount = (exercise: Exercise): number => exercise.amountPerRound ?? 1;

export function formatExercisePrescription(exercise: Exercise, amount: number): string {
  return [formatAmount(exercise.measurement, amount) + ' ' + exercise.name, formatLoad(exercise.load)]
    .filter(Boolean).join(' · ');
}

export function formatExerciseTotal(exercise: Exercise, amount: number): string {
  const load = exercise.measurement.type === 'reps'
    ? formatTotalLoad(exercise.load, amount)
    : formatLoad(exercise.load);
  return [formatAmount(exercise.measurement, amount), load].filter(Boolean).join(' · ');
}

export function formatRoundLabel(round: Round, workout: Workout): string {
  if (round.kind === 'buy-in') return 'Buy-in';
  if (round.kind === 'buy-out') return 'Buy-out';
  if (round.kind === 'partial') return 'Partial round';
  return `${workout.ladderType === 'emom' ? 'Interval' : 'Round'} ${round.roundNumber}`;
}

export function getWorkoutResult(workout: Workout) {
  const strategy = getWorkoutStrategy(workout);
  const completedRounds = workout.rounds.filter(round => round.kind === undefined || round.kind === 'main').length;
  const partialRound = workout.rounds.some(round => round.kind === 'partial');
  const buyInOut = workout.hasBuyInOut ? workout.buyInOutExercise : undefined;
  const entries = workout.exercises.map(exercise => ({
    key: String(exercise.position),
    name: exercise.name,
    exercise,
    amount: strategy.calculateTotalAmount(exercise, completedRounds),
  }));
  if (buyInOut && workout.buyInCompleted) {
    entries.unshift({ key: 'buy-in', name: `Buy-in · ${buyInOut.name}`, exercise: buyInOut, amount: buyInOutAmount(buyInOut) });
  }
  if (buyInOut && workout.buyOutCompleted) {
    entries.push({ key: 'buy-out', name: `Buy-out · ${buyInOut.name}`, exercise: buyInOut, amount: buyInOutAmount(buyInOut) });
  }
  const distanceEntries = entries.filter(entry => entry.exercise.measurement.type === 'distance');
  const meters = distanceEntries.reduce((sum, entry) => sum + entry.amount, 0);
  return {
    completedRounds,
    partialRound,
    entries,
    totalDistance: distanceEntries.length > 1
      ? formatAmount({ type: 'distance', displayUnit: meters >= 1000 ? 'km' : 'm' }, meters)
      : undefined,
  };
}
