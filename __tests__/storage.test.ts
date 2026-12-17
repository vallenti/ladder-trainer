import AsyncStorage from '@react-native-async-storage/async-storage';
import { loadWorkoutHistory, loadWorkouts, saveWorkouts } from '../src/utils/storage';
import { useExerciseStore } from '../src/store/exerciseStore';
import { getWorkoutResult } from '../src/utils/workoutAmounts';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

describe('storage hydration contracts', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('rehydrates template dates from persisted JSON', async () => {
    await AsyncStorage.setItem('@workouts', JSON.stringify([
      { id: 't1', name: 'Test', exercises: [], restPeriodSeconds: 0, ladderType: 'christmas', maxRounds: 1, createdAt: '2026-01-02T03:04:05.000Z' },
    ]));
    const [template] = await loadWorkouts();
    expect(template.createdAt).toBeInstanceOf(Date);
    expect(template.createdAt.toISOString()).toBe('2026-01-02T03:04:05.000Z');
  });

  it('rehydrates workout and round dates', async () => {
    await AsyncStorage.setItem('@workout_history', JSON.stringify([
      { id: 'w1', startTime: '2026-01-02T03:04:05.000Z', endTime: '2026-01-02T03:05:05.000Z', rounds: [{ roundNumber: 1, startTime: '2026-01-02T03:04:05.000Z', endTime: '2026-01-02T03:04:15.000Z', duration: 10 }] },
    ]));
    const [workout] = await loadWorkoutHistory();
    expect(workout.startTime).toBeInstanceOf(Date);
    expect(workout.rounds[0].endTime).toBeInstanceOf(Date);
  });

  it('hydrates EMOM distance and uses the same canonical prescription after saving', async () => {
    const run = { name: 'Run', position: 1, unit: 'km', repsPerRound: 5 };
    await AsyncStorage.setItem('@workouts', JSON.stringify([{
      id: 'legacy-emom', name: 'Run Intervals', ladderType: 'emom', exercises: [run],
      emomIntervals: [{ id: 'run', position: 1, type: 'work', exercises: [run] }],
      createdAt: '2026-01-02T03:04:05.000Z',
    }]));
    const [original] = await loadWorkouts();
    expect(original.exercises[0]).toMatchObject({
      amountPerRound: 5000,
      measurement: { type: 'distance', displayUnit: 'km' },
    });
    expect(original.emomIntervals?.[0].exercises[0]).toEqual(original.exercises[0]);
    await saveWorkouts([original]);
    expect(await loadWorkouts()).toEqual([original]);
  });

  it('retains existing buy-in amounts and removes a known legacy AMRAP timeout from complete rounds', async () => {
    const startTime = '2026-01-02T03:04:05.000Z';
    const endTime = '2026-01-02T03:05:05.000Z';
    await AsyncStorage.setItem('@workout_history', JSON.stringify([{
      id: 'legacy-amrap', templateName: 'Legacy AMRAP', ladderType: 'amrap', maxRounds: 999,
      status: 'completed', totalTime: 60, timeCap: 60, currentRoundIndex: 1, startTime, endTime,
      exercises: [{ name: 'Run', position: 1, unit: 'meters', startingReps: 400, stepSize: 0, partialReps: 250 }],
      hasBuyInOut: true, buyInCompleted: true, buyOutCompleted: false,
      buyInOutExercise: { name: 'Row', position: 0, unit: 'km' },
      rounds: [
        { roundNumber: 1, startTime, endTime: '2026-01-02T03:04:40.000Z', duration: 35 },
        { roundNumber: 2, startTime: '2026-01-02T03:04:40.000Z', endTime, duration: 25 },
      ],
    }]));
    const [workout] = await loadWorkoutHistory();
    const result = getWorkoutResult(workout);
    expect(result.completedRounds).toBe(1);
    expect(result.partialRound).toBe(true);
    expect(result.entries.map(entry => entry.amount)).toEqual([1000, 650]);
  });

  it('hydrates older catalog suggestions while preserving user-created exercises', async () => {
    await AsyncStorage.setItem('@exercises_initialized', 'true');
    await AsyncStorage.setItem('@exercise_catalog', JSON.stringify([
      { id: 'run', name: 'Run', suggestedUnit: 'meters', isCustom: false },
      { id: 'carry', name: 'Carry', suggestedUnit: 'km', supportsLoad: true, isCustom: true },
    ]));
    await useExerciseStore.getState().loadExercises();
    expect(useExerciseStore.getState().exercises).toMatchObject([
      { id: 'run', measurement: { type: 'distance', displayUnit: 'm' }, supportsLoad: false },
      { id: 'carry', measurement: { type: 'distance', displayUnit: 'km' }, supportsLoad: true, isCustom: true },
    ]);
  });
});
