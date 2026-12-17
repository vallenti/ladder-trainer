import { EmomInterval, Exercise, LadderType, Template, Workout } from '../types';
import { getEmomInterval } from './emom';

export interface RoundExercise {
  exercise: Exercise;
  amount: number;
}

export interface LadderStrategy {
  getExercisesForRound(roundNumber: number, exercises: Exercise[]): RoundExercise[];
  calculateTotalAmount(exercise: Exercise, completedRounds: number): number;
  getDescription(): string;
}

abstract class RoundStrategy implements LadderStrategy {
  abstract getExercisesForRound(roundNumber: number, exercises: Exercise[]): RoundExercise[];
  abstract getDescription(): string;

  calculateTotalAmount(exercise: Exercise, completedRounds: number): number {
    let total = 0;
    const exercises = [exercise];
    for (let round = 1; round <= completedRounds; round += 1) {
      const entry = this.getExercisesForRound(round, exercises).find(item => item.exercise.position === exercise.position);
      total += entry?.amount ?? 0;
    }
    return total;
  }
}

function sharedLadderAmount(exercise: Exercise, count: number): number {
  if (exercise.measurement.type !== 'distance') return count;
  const base = exercise.amountPerRound ?? 0;
  return exercise.distanceMode === 'ladder' ? base * Math.max(0, count) : base;
}

export class ChristmasLadderStrategy extends RoundStrategy {
  getExercisesForRound(roundNumber: number, exercises: Exercise[]): RoundExercise[] {
    return exercises.filter(exercise => exercise.position <= roundNumber)
      .sort((a, b) => b.position - a.position)
      .map(exercise => ({ exercise, amount: sharedLadderAmount(exercise, exercise.position) }));
  }

  getDescription(): string {
    return 'Each round adds a new exercise and repeats the previous exercises in reverse order.';
  }
}

abstract class SharedLadderStrategy extends RoundStrategy {
  protected abstract count(round: number): number;

  getExercisesForRound(roundNumber: number, exercises: Exercise[]): RoundExercise[] {
    const count = this.count(roundNumber);
    return exercises.map(exercise => ({ exercise, amount: sharedLadderAmount(exercise, count) }));
  }
}

export class AscendingLadderStrategy extends SharedLadderStrategy {
  constructor(private stepSize = 1, private startingReps = stepSize) { super(); }

  protected count(round: number): number {
    return this.startingReps + (round - 1) * this.stepSize;
  }

  getDescription(): string {
    return `The ladder count increases by ${this.stepSize} each round.`;
  }
}

export class DescendingLadderStrategy extends SharedLadderStrategy {
  constructor(private stepSize = 1, maxRounds = 10, private startingReps = maxRounds * stepSize) { super(); }

  protected count(round: number): number {
    return this.startingReps - (round - 1) * this.stepSize;
  }

  getDescription(): string {
    return `The ladder count decreases by ${this.stepSize} each round.`;
  }
}

export class PyramidLadderStrategy extends SharedLadderStrategy {
  constructor(private stepSize = 1, private maxRounds = 10) { super(); }

  protected count(round: number): number {
    return Math.min(round, this.maxRounds - round + 1) * this.stepSize;
  }

  getDescription(): string {
    return 'The ladder count rises to a peak and then falls.';
  }
}

export class ReversePyramidLadderStrategy extends SharedLadderStrategy {
  constructor(private stepSize = 1, private maxRounds = 10) { super(); }

  protected count(round: number): number {
    const peak = Math.ceil(this.maxRounds / 2);
    return (peak - Math.min(round - 1, this.maxRounds - round)) * this.stepSize;
  }

  getDescription(): string {
    return 'The ladder count falls to a low point and then rises.';
  }
}

export class FlexibleLadderStrategy extends RoundStrategy {
  getExercisesForRound(roundNumber: number, exercises: Exercise[]): RoundExercise[] {
    return exercises.map(exercise => {
      const direction = exercise.direction ?? 'ascending';
      const change = direction === 'constant' ? 0 : (exercise.stepSize || 1) * (roundNumber - 1);
      const start = exercise.startingAmount || 1;
      const amount = Math.max(0, start + (direction === 'descending' ? -change : change));
      return { exercise, amount };
    });
  }

  getDescription(): string {
    return 'Each exercise can stay fixed, increase or decrease each round.';
  }
}

export class ChipperLadderStrategy extends RoundStrategy {
  getExercisesForRound(roundNumber: number, exercises: Exercise[]): RoundExercise[] {
    const exercise = exercises.find(item => item.position === roundNumber);
    return exercise ? [{ exercise, amount: exercise.fixedAmount ?? 0 }] : [];
  }

  getDescription(): string {
    return 'Complete each exercise once in order. Each exercise has a fixed amount.';
  }
}

export class AMRAPLadderStrategy extends RoundStrategy {
  getExercisesForRound(roundNumber: number, exercises: Exercise[]): RoundExercise[] {
    return exercises.map(exercise => {
      const step = exercise.direction === 'constant' ? 0 : exercise.stepSize ?? 0;
      const amount = (exercise.startingAmount || 1) + (roundNumber - 1) * step;
      return { exercise, amount: Math.max(0, amount) };
    });
  }

  calculateTotalAmount(exercise: Exercise, completedRounds: number): number {
    return super.calculateTotalAmount(exercise, completedRounds) + (exercise.partialAmount ?? 0);
  }

  getDescription(): string {
    return 'Complete as many rounds as possible within the time cap. Each exercise can stay fixed or increase.';
  }
}

export class ForRepsLadderStrategy extends RoundStrategy {
  getExercisesForRound(_roundNumber: number, exercises: Exercise[]): RoundExercise[] {
    return exercises.map(exercise => ({ exercise, amount: exercise.amountPerRound ?? 0 }));
  }

  getDescription(): string {
    return 'Complete a fixed number of rounds with the same exercises and amounts each round.';
  }
}

export class EMOMLadderStrategy extends RoundStrategy {
  constructor(private intervals: EmomInterval[] = []) { super(); }

  getExercisesForRound(roundNumber: number): RoundExercise[] {
    const interval = getEmomInterval(roundNumber, this.intervals);
    if (!interval || interval.type === 'rest') return [];
    return interval.exercises.map(exercise => ({ exercise, amount: exercise.amountPerRound ?? 0 }));
  }

  getDescription(): string {
    return 'Complete the prescribed amount during each work interval. The sequence repeats, including optional rest intervals.';
  }
}

export function getLadderStrategy(
  ladderType: LadderType,
  stepSize = 1,
  maxRounds?: number,
  startingReps?: number,
  emomIntervals?: EmomInterval[],
): LadderStrategy {
  switch (ladderType) {
    case 'christmas':
      return new ChristmasLadderStrategy();
    case 'ascending':
      return new AscendingLadderStrategy(stepSize, startingReps || undefined);
    case 'descending':
      return new DescendingLadderStrategy(stepSize, maxRounds, startingReps || undefined);
    case 'pyramid':
      return new PyramidLadderStrategy(stepSize, maxRounds);
    case 'reversepyramid':
      return new ReversePyramidLadderStrategy(stepSize, maxRounds);
    case 'flexible':
      return new FlexibleLadderStrategy();
    case 'chipper':
      return new ChipperLadderStrategy();
    case 'amrap':
      return new AMRAPLadderStrategy();
    case 'forreps':
      return new ForRepsLadderStrategy();
    case 'emom':
      return new EMOMLadderStrategy(emomIntervals);
  }
}

type LadderConfiguration = Pick<Template | Workout, 'ladderType' | 'stepSize' | 'maxRounds' | 'startingReps' | 'emomIntervals'>;

export const getWorkoutStrategy = (workout: LadderConfiguration): LadderStrategy =>
  getLadderStrategy(workout.ladderType, workout.stepSize || 1, workout.maxRounds, workout.startingReps, workout.emomIntervals);
