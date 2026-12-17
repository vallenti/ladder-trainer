import AsyncStorage from '@react-native-async-storage/async-storage';
import { useActiveWorkoutStore } from '../src/store/activeWorkoutStore';
import type { Template } from '../src/types';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

const template: Template = {
  id: 'emom-template',
  name: 'EMOM test',
  ladderType: 'emom',
  exercises: [{ position: 1, name: 'Burpees', measurement: { type: 'reps' }, amountPerRound: 10 }],
  restPeriodSeconds: 0,
  maxRounds: 4,
  intervalSeconds: 60,
  emomCycles: 2,
  emomIntervals: [
    { id: 'work', position: 1, type: 'work', exercises: [{ position: 1, name: 'Burpees', measurement: { type: 'reps' }, amountPerRound: 10 }] },
    { id: 'rest', position: 2, type: 'rest', exercises: [] },
  ],
  isBenchmark: false,
  source: 'user',
  createdAt: new Date('2026-01-01T00:00:00Z'),
};

describe('EMOM active workout lifecycle', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    await useActiveWorkoutStore.getState().discardPausedWorkout();
  });

  it('deep-snapshots the schedule and synchronizes automatically elapsed intervals', () => {
    useActiveWorkoutStore.getState().startWorkout(template);
    template.emomIntervals![0].exercises[0].name = 'Changed later';
    useActiveWorkoutStore.getState().syncEmomProgress(3);

    const workout = useActiveWorkoutStore.getState().activeWorkout!;
    expect(workout.emomIntervals![0].exercises[0].name).toBe('Burpees');
    expect(workout.rounds).toHaveLength(3);
    expect(workout.rounds.map(round => round.duration)).toEqual([60, 60, 60]);
    expect(workout.currentRoundIndex).toBe(3);
    template.emomIntervals![0].exercises[0].name = 'Burpees';
  });

  it('checkpoints a background EMOM without marking it paused', async () => {
    useActiveWorkoutStore.getState().startWorkout(template);
    await useActiveWorkoutStore.getState().checkpointWorkout(75, 0);
    const stored = JSON.parse((await AsyncStorage.getItem('@ladder_trainer_paused_workout'))!);
    expect(stored.isPaused).toBe(false);
  });
});

describe('distance workout lifecycle', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    await useActiveWorkoutStore.getState().discardPausedWorkout();
  });

  it('restores legacy paused distance and its display unit across repeated saves', async () => {
    const when = '2026-01-01T00:00:00.000Z';
    await AsyncStorage.setItem('@ladder_trainer_paused_workout', JSON.stringify({
      activeWorkout: {
        id: 'paused', ladderType: 'forreps', maxRounds: 3, currentRoundIndex: 1, startTime: when,
        exercises: [{ name: 'Run', position: 1, unit: 'km', repsPerRound: 5 }],
        rounds: [{ roundNumber: 1, startTime: when, duration: 30 }],
      },
      isPaused: true, currentRoundStartTime: when, elapsedTime: 45, totalPausedTime: 0, pauseStartTime: 100,
    }));
    const store = useActiveWorkoutStore.getState();
    expect(await store.loadPausedWorkout()).toBe(true);
    await store.pauseWorkout(45, 0);
    expect(await store.loadPausedWorkout()).toBe(true);
    const restored = useActiveWorkoutStore.getState().activeWorkout!;
    expect(restored.currentRoundIndex).toBe(1);
    expect(restored.exercises[0]).toMatchObject({ amountPerRound: 5000, measurement: { type: 'distance', displayUnit: 'km' } });
  });

  it('snapshots distance and records buy-in, main round and buy-out separately', () => {
    const exercise = { name: 'Run', position: 1, amountPerRound: 1500, measurement: { type: 'distance' as const, displayUnit: 'km' as const } };
    const store = useActiveWorkoutStore.getState();
    store.startWorkout({
      ...template, ladderType: 'forreps', maxRounds: 1, emomIntervals: undefined,
      exercises: [exercise], hasBuyInOut: true, buyInOutExercise: { ...exercise, position: 0, amountPerRound: 400 },
    });
    exercise.amountPerRound = 4000;
    store.completeBuyIn();
    store.startCurrentRound();
    store.completeRound();
    store.startNextRound();
    store.completeBuyOut();
    const active = useActiveWorkoutStore.getState().activeWorkout!;
    expect(active.exercises[0].amountPerRound).toBe(1500);
    expect(active.rounds.map(round => round.kind)).toEqual(['buy-in', 'main', 'buy-out']);
    expect(active.rounds.map(round => round.roundNumber)).toEqual([1, 1, 2]);
  });

  it('retains the partial AMRAP round and resumes a pending buy-out after reload', async () => {
    const store = useActiveWorkoutStore.getState();
    const run = { name: 'Run', position: 1, startingAmount: 400, measurement: { type: 'distance' as const, displayUnit: 'm' as const } };
    store.startWorkout({
      ...template, ladderType: 'amrap', maxRounds: 999, emomIntervals: undefined,
      exercises: [run], hasBuyInOut: true, buyInOutExercise: { ...run, position: 0, amountPerRound: 800 },
    });
    store.completeBuyIn();
    store.startCurrentRound();
    store.completeRound();
    store.startNextRound();
    store.startAmrapBuyOut();
    store.startAmrapBuyOut();
    await store.pauseWorkout(60, 0);
    expect(await store.loadPausedWorkout()).toBe(true);
    store.resumeWorkout();
    store.completeBuyOut();
    const finished = useActiveWorkoutStore.getState().activeWorkout!;
    expect(finished.amrapTimeCapReached).toBe(true);
    expect(finished.rounds.map(round => round.kind)).toEqual(['buy-in', 'main', 'partial', 'buy-out']);
    expect(finished.buyOutCompleted).toBe(true);
  });
});
