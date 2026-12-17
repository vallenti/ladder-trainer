import { Exercise, LadderType, Workout } from '../src/types';
import { getLadderStrategy } from '../src/utils/ladderStrategies';
import { formatAmount, legacyMeasurement, parseAmount } from '../src/utils/measurement';
import { hydrateExercise } from '../src/utils/measurementMigration';
import { formatExerciseTotal, getWorkoutResult } from '../src/utils/workoutAmounts';

const run: Exercise = {
  position: 1,
  name: 'Run',
  measurement: { type: 'distance', displayUnit: 'm' },
  amountPerRound: 1500,
};
const km = { type: 'distance', displayUnit: 'km' } as const;

describe('distance amounts', () => {
  it('accepts long runs and converts display units at whole-meter precision', () => {
    expect(parseAmount('1500', run.measurement)).toBe(1500);
    expect(formatAmount(km, 1500)).toBe('1.5 km');
    expect(parseAmount('42,195', km)).toBe(42195);
    expect(parseAmount('0.001', km)).toBe(1);
    expect(parseAmount('1.2345', km)).toBeUndefined();
    expect(parseAmount('1500.4', run.measurement)).toBeUndefined();
    expect(parseAmount('5abc', km)).toBeUndefined();
    expect(parseAmount('NaN', km)).toBeUndefined();
    expect(parseAmount('0', km)).toBeUndefined();
    expect(parseAmount('0', km, { min: 0 })).toBe(0);
  });

  it('normalizes known aliases and retains custom labels', () => {
    expect(legacyMeasurement(' KILOMETRES ')).toEqual(km);
    expect(legacyMeasurement('lengths')).toEqual({ type: 'custom', unit: 'lengths' });
    expect(legacyMeasurement('constructor')).toEqual({ type: 'custom', unit: 'constructor' });
  });

  it('converts legacy kilometer progression and partial work once', () => {
    const legacy = { name: 'Run', position: 1, unit: 'km', startingReps: 2, stepSize: 1, partialReps: 0.25 };
    const converted = hydrateExercise(legacy);
    expect(converted).toMatchObject({ measurement: km, startingAmount: 2000, stepSize: 1000, partialAmount: 250 });
    expect(hydrateExercise(JSON.parse(JSON.stringify(converted)))).toEqual(converted);
  });

  it('preserves legacy shared ladder prescriptions in the selected unit', () => {
    const exercise = hydrateExercise({ name: 'Run', position: 2, unit: 'km' }, true);
    const strategy = getLadderStrategy('christmas');
    expect(strategy.getExercisesForRound(1, [exercise])).toEqual([]);
    expect(strategy.getExercisesForRound(2, [exercise])[0].amount).toBe(2000);
    expect(strategy.calculateTotalAmount(exercise, 3)).toBe(4000);
  });

  it.each<[LadderType, number, number]>([
    ['christmas', 1500, 4500],
    ['ascending', 6000, 18000],
    ['descending', 7500, 22500],
    ['pyramid', 6000, 12000],
    ['reversepyramid', 3000, 15000],
  ])('supports fixed and ladder distance in %s', (type, roundTwo, total) => {
    const strategy = getLadderStrategy(type, 2, 3, type === 'descending' ? 7 : 2);
    const progression: Exercise = { ...run, distanceMode: 'ladder' };
    expect(strategy.getExercisesForRound(2, [run])[0].amount).toBe(1500);
    expect(strategy.calculateTotalAmount(run, 3)).toBe(4500);
    expect(strategy.getExercisesForRound(2, [progression])[0].amount).toBe(roundTwo);
    expect(strategy.calculateTotalAmount(progression, 3)).toBe(total);
  });

  it('uses the same distance math in fixed, flexible, and EMOM workouts', () => {
    expect(getLadderStrategy('forreps').calculateTotalAmount(run, 5)).toBe(7500);
    expect(getLadderStrategy('chipper').calculateTotalAmount({ ...run, fixedAmount: 5000 }, 3)).toBe(5000);
    const descending: Exercise = { ...run, direction: 'descending', startingAmount: 1500, stepSize: 500 };
    expect(getLadderStrategy('flexible').calculateTotalAmount(descending, 4)).toBe(3000);
    const intervals = [
      { id: 'run', position: 1, type: 'work' as const, exercises: [run] },
      { id: 'rest', position: 2, type: 'rest' as const, exercises: [] },
    ];
    expect(getLadderStrategy('emom', 1, 4, undefined, intervals).calculateTotalAmount(run, 4)).toBe(3000);
  });

  it('counts completed AMRAP rounds and partial meters without counting buy-in as a main round', () => {
    const when = new Date();
    const carry = { ...run, name: 'Farmers Carry', amountPerRound: 100, load: { valueKg: 24, displayUnit: 'kg' as const } };
    const workout: Workout = {
      id: 'amrap', templateName: 'AMRAP', ladderType: 'amrap', maxRounds: 999, currentRoundIndex: 3,
      restPeriodSeconds: 0, status: 'completed', totalTime: 90, startTime: when,
      hasBuyInOut: true, buyInOutExercise: carry, buyInCompleted: true, buyOutCompleted: false,
      exercises: [{ ...run, startingAmount: 400, stepSize: 0, partialAmount: 250 }],
      rounds: [
        { kind: 'buy-in', roundNumber: 1, startTime: when, duration: 10 },
        ...[1, 2, 3].map(roundNumber => ({ kind: 'main' as const, roundNumber, startTime: when, duration: 20 })),
        { kind: 'partial', roundNumber: 4, startTime: when, duration: 20 },
      ],
    };
    const result = getWorkoutResult(workout);
    expect(result.completedRounds).toBe(3);
    expect(result.entries.map(entry => entry.amount)).toEqual([100, 1450]);
    expect(result.totalDistance).toBe('1.55 km');
    expect(formatExerciseTotal(carry, 500)).toBe('500 m · 24 kg');
    expect(formatExerciseTotal({ ...carry, measurement: { type: 'reps' } }, 10)).toBe('10 reps · 240 kg');
  });
});
