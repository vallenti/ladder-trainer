import type { Exercise, Workout } from '../types';
import { getWorkoutResult } from './workoutAmounts';

export const validRpe = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 10;

export function hydrateInsightFields(workout: Workout) {
  return {
    templateId: typeof workout.templateId === 'string' ? workout.templateId : undefined,
    sessionSeconds: workout.sessionSeconds && Number.isFinite(workout.sessionSeconds) && workout.sessionSeconds > 0
      ? workout.sessionSeconds : undefined,
    sessionRpe: validRpe(workout.sessionRpe) ? workout.sessionRpe : undefined,
  };
}

export function sessionDuration(workout: Workout, elapsed: number) {
  if (workout.ladderType === 'emom' && workout.intervalSeconds) return workout.maxRounds * workout.intervalSeconds;
  if (workout.ladderType === 'amrap' && !workout.hasBuyInOut && workout.timeCap && elapsed >= workout.timeCap) {
    return workout.timeCap;
  }
  return Number.isFinite(elapsed) && elapsed > 0 ? Math.round(elapsed * 1000) / 1000 : undefined;
}

function prescription(ex: Exercise) {
  const { measurement } = ex;
  return [
    ex.position, ex.name, measurement.type, measurement.type === 'custom' ? measurement.unit : undefined,
    ex.load?.valueKg, ex.bodyweightPercent, ex.workRule, ex.fixedAmount, ex.startingAmount, ex.amountPerRound,
    ex.stepSize, ex.direction, ex.distanceMode,
  ];
}

// Only prescription fields participate. A partial score and the unit used to display a load can change.
function signature(w: Workout) {
  return JSON.stringify([
    w.variant, w.ladderType, w.maxRounds, w.startingReps, w.stepSize, w.timeCap, w.restPeriodSeconds,
    w.exercises.map(prescription), w.hasBuyInOut && w.buyInOutExercise
      ? [prescription(w.buyInOutExercise), w.buyInOutRestSeconds ?? 0] : null,
  ]);
}

function individualOutput(w: Workout) {
  return w.ladderType !== 'emom' && (!w.participation || w.participation === 'solo')
    && !w.exercises.some(ex => ex.workRule) && !w.buyInOutExercise?.workRule;
}

function completeScore(w: Workout, result: ReturnType<typeof getWorkoutResult>) {
  if (!w.sessionSeconds || !w.templateId || !Number.isFinite(w.startTime.getTime())
      || w.status !== 'completed' || !individualOutput(w)) return false;
  if (w.hasBuyInOut && !(w.buyInCompleted && w.buyOutCompleted)) return false;
  if (w.ladderType !== 'amrap') return result.completedRounds === w.maxRounds;
  return !!w.timeCap && w.sessionSeconds === w.timeCap && !w.hasBuyInOut
    && result.entries.every(e => e.exercise.measurement.type === 'reps'
      && (!result.partialRound || e.exercise.partialAmount !== undefined));
}

type Comparison = { kind: 'reps' | 'seconds'; difference: number; sameEffort: boolean };

function compare(w: Workout, history: Workout[], result: ReturnType<typeof getWorkoutResult>): Comparison | undefined {
  if (!completeScore(w, result)) return;
  const key = signature(w);
  let previous: Workout | undefined;
  for (const other of history) {
    if (other.id === w.id || other.templateId !== w.templateId || other.startTime >= w.startTime
        || (previous && previous.startTime >= other.startTime) || !individualOutput(other)) continue;
    if (signature(other) === key && completeScore(other, getWorkoutResult(other))) previous = other;
  }
  if (!previous) return;
  const sameEffort = w.sessionRpe !== undefined && w.sessionRpe === previous.sessionRpe;
  if (w.ladderType === 'amrap') {
    const total = (score: typeof result) => score.entries.reduce((sum, e) => sum + e.amount, 0);
    return { kind: 'reps', difference: total(result) - total(getWorkoutResult(previous)), sameEffort };
  }
  return { kind: 'seconds', difference: previous.sessionSeconds! - w.sessionSeconds!, sameEffort };
}

export function getWorkoutInsights(w: Workout, history: Workout[]) {
  const result = getWorkoutResult(w);
  const individual = individualOutput(w);
  const repEntries = individual ? result.entries.filter(e => e.exercise.measurement.type === 'reps') : [];
  const reps = repEntries.length ? repEntries.reduce((sum, e) => sum + e.amount, 0) : undefined;
  const volumeKg = repEntries.reduce((sum, { exercise, amount }) => {
    const kg = exercise.load?.valueKg;
    return kg && Number.isFinite(kg) && kg > 0 ? sum + amount * kg : sum;
  }, 0);
  const provisional = result.partialRound && w.exercises.some(ex => ex.partialAmount === undefined);
  const repAmrap = w.ladderType === 'amrap' && !w.hasBuyInOut && reps !== undefined
    && repEntries.length === result.entries.length;
  const minutes = w.sessionSeconds && w.sessionSeconds > 0 ? w.sessionSeconds / 60 : undefined;
  return {
    reps, volumeKg, provisional,
    amrapScore: repAmrap ? {
      rounds: result.completedRounds,
      extraReps: w.exercises.reduce((total, ex) => total + (ex.partialAmount ?? 0), 0),
    } : undefined,
    repsPerMinute: minutes && reps !== undefined && repEntries.length === result.entries.length && !provisional
      ? reps / minutes : undefined,
    trainingLoad: minutes && validRpe(w.sessionRpe) ? Math.round(minutes * w.sessionRpe) : undefined,
    comparison: compare(w, history, result),
  };
}
