import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  BENCHMARK_REVISION_KEY, BENCHMARKS_INITIALIZED_KEY, generateBenchmarkWorkouts,
} from '../src/constants/benchmarkWorkouts';
import { getWorkoutStrategy } from '../src/utils/ladderStrategies';
import { formatExercisePrescription, getWorkoutResult } from '../src/utils/workoutAmounts';
import { filterWorkoutsByName } from '../src/utils/workoutSearch';
import { initializeBenchmarkWorkouts, loadWorkouts, restoreBenchmarkWorkouts } from '../src/utils/storage';
import { useWorkoutStore } from '../src/store/workoutStore';
import { useActiveWorkoutStore } from '../src/store/activeWorkoutStore';
import { useWorkoutHistoryStore } from '../src/store/workoutHistoryStore';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

const catalog = generateBenchmarkWorkouts();
const additions = generateBenchmarkWorkouts(1);
const named = (name: string) => catalog.find(w => w.name === name)!;
const amounts = (name: string, round = 1) => {
  const template = named(name);
  return getWorkoutStrategy(template).getExercisesForRound(round, template.exercises).map(item => item.amount);
};

beforeEach(async () => {
  await AsyncStorage.clear();
  useWorkoutHistoryStore.setState({ workoutHistory: [] });
});

afterEach(() => jest.restoreAllMocks());

describe('catalog prescriptions', () => {
  it('keeps the original IDs and adds exactly the approved templates', () => {
    expect(catalog).toHaveLength(244);
    expect(new Set(catalog.map(w => w.id)).size).toBe(244);
    expect(new Set(catalog.map(w => w.name)).size).toBe(244);
    expect(named('Fran').id).toBe('benchmark_0');
    expect(named('Cindy').id).toBe('benchmark_10');
    expect(additions).toHaveLength(230);
    const count: Record<string, number> = {};
    for (const w of additions) {
      expect(w.id).toMatch(/^benchmark_cf_(girl|hero|test)_[a-z0-9_]+$/);
      count[w.ladderType] = (count[w.ladderType] ?? 0) + 1;
    }
    expect(count).toEqual({ forreps: 130, chipper: 51, descending: 10, ascending: 1, flexible: 5, amrap: 33 });
    expect(filterWorkoutsByName(additions, 'hidalgo')).toHaveLength(1);
    expect(named('Murph')).toBeUndefined();
  });

  it('validates every station, round and total after saving and reloading', async () => {
    await initializeBenchmarkWorkouts();
    const saved = await loadWorkouts();
    expect(saved).toEqual(catalog.map(w => ({ ...w, createdAt: expect.any(Date) })));
    for (const w of saved.slice(14)) {
      expect(w.exercises.length).toBeGreaterThan(0);
      expect(w.exercises.length).toBeLessThanOrEqual(12);
      expect(w.exercises.map(ex => ex.position)).toEqual(w.exercises.map((_, i) => i + 1));
      if (w.ladderType === 'chipper') expect(w.maxRounds).toBe(w.exercises.length);
      if (w.ladderType === 'amrap') {
        expect(w.maxRounds).toBe(999);
        expect(w.timeCap).toBeGreaterThan(0);
      }
      if (w.hasBuyInOut) expect(w.buyInOutExercise?.amountPerRound).toBeGreaterThan(0);
      const rounds = w.ladderType === 'amrap' ? 3 : w.maxRounds;
      const strategy = getWorkoutStrategy(w);
      const totals = w.exercises.map(() => 0);
      for (let i = 1; i <= rounds; i++) {
        const entries = strategy.getExercisesForRound(i, w.exercises);
        expect(entries).toHaveLength(w.ladderType === 'chipper' ? 1 : w.exercises.length);
        for (const { exercise, amount } of entries) {
          expect(Number.isSafeInteger(amount) && amount > 0).toBe(true);
          expect(exercise.name.trim().length).toBeGreaterThan(0);
          expect(exercise.name.length).toBeLessThanOrEqual(100);
          expect(formatExercisePrescription(exercise, amount)).not.toMatch(/undefined|NaN/);
          totals[exercise.position - 1] += amount;
        }
      }
      expect(w.exercises.map(ex => strategy.calculateTotalAmount(ex, rounds))).toEqual(totals);
    }
  });

  it('preserves variable progressions, repeated stations, exact units, loads and rests', () => {
    expect(amounts('Cindy')).toEqual([5, 10, 15]);
    expect(amounts('Amanda', 3)).toEqual([5, 5]);
    expect(amounts('Carse', 7)).toEqual([50, 3, 3, 3, 3]);
    expect(amounts('J.J.', 10)).toEqual([10, 1]);
    expect(amounts('Feeks', 8)).toEqual([1600, 16]);
    expect(amounts('CHAD1000x')).toEqual([1000]);
    expect(amounts('Run 5K')).toEqual([5000]);
    expect(named('Donny').exercises.map(e => e.fixedAmount)).toEqual([21,21,15,15,9,9,9,9,15,15,21,21]);
    expect(named('Barbara').restPeriodSeconds).toBe(180);
    expect(named('Gunny').exercises[0].load?.displayUnit).toBe('lb');
    expect(named('DT').exercises[0].load).toBeUndefined();
    expect(named('Pat').id).not.toBe(named('Wes').id);
  });

  it('counts completed rounds and partial distance once across history reloads', async () => {
    const store = useActiveWorkoutStore.getState();
    store.startWorkout(named('Barraza'));
    store.completeRound();
    store.startNextRound();
    await store.pauseWorkout(60, 0);
    expect(await store.loadPausedWorkout()).toBe(true);
    store.resumeWorkout();
    expect(useActiveWorkoutStore.getState().activeWorkout?.currentRoundIndex).toBe(1);
    store.completeRound('partial');
    await store.completeWorkout();
    const history = useWorkoutHistoryStore.getState();
    const [session] = history.workoutHistory;
    await history.savePartialRoundAmounts(session.id, session.exercises.map((ex, i) => ({
      ...ex, partialAmount: i === 0 ? 125 : 0,
    })));
    await history.loadHistory();
    const result = getWorkoutResult(useWorkoutHistoryStore.getState().workoutHistory[0]);
    expect(result.completedRounds).toBe(1);
    expect(result.partialRound).toBe(true);
    expect(result.entries.map(e => e.amount)).toEqual([325, 9, 6]);
  });
});

describe('benchmark delivery', () => {
  it('retains user data, legacy edits and deletions, and only restores by explicit request', async () => {
    const edited = { ...named('Fran'), name: 'My Fran', isBenchmark: false };
    const custom = { ...named('Fran'), id: 'my-id', name: 'Amanda', source: 'user' };
    const cindy = { ...named('Cindy'), exercises: named('Cindy').exercises.map((ex, i) => ({
      position: ex.position, name: ex.name, unit: 'reps', repsPerRound: [5, 10, 15][i],
    })) };
    await AsyncStorage.setItem('@workouts', JSON.stringify([edited, custom, cindy]));
    await AsyncStorage.setItem(BENCHMARKS_INITIALIZED_KEY, 'true');
    await AsyncStorage.setItem('@workout_history', 'untouched');
    await AsyncStorage.setItem('@ladder_trainer_paused_workout', 'untouched');
    const store = useWorkoutStore.getState();
    await store.loadWorkouts();
    expect(store.getWorkout('benchmark_1')).toBeUndefined();
    expect(store.getWorkout(edited.id)).toEqual(edited);
    expect(store.getWorkout(custom.id)).toEqual(custom);
    expect(store.getWorkout(cindy.id)?.exercises.map(ex => ex.startingAmount)).toEqual([5,10,15]);
    expect(store.getBenchmarkWorkouts()).toHaveLength(232);
    await store.deleteWorkout(named('Amanda').id);
    await store.loadWorkouts();
    expect(store.getWorkout(named('Amanda').id)).toBeUndefined();
    await store.restoreBenchmarks();
    expect(store.getWorkout(custom.id)).toEqual(custom);
    expect(store.getWorkout(edited.id)?.name).toBe('Fran');
    expect(store.getBenchmarkWorkouts()).toHaveLength(245);
    expect(await AsyncStorage.getItem('@workout_history')).toBe('untouched');
    expect(await AsyncStorage.getItem('@ladder_trainer_paused_workout')).toBe('untouched');
  });

  it.each(['{', '{}', '[null]', '[{"id":"test","exercises":[null]}]'])('leaves malformed data untouched (%s)', async raw => {
    await AsyncStorage.setItem('@workouts', raw);
    await expect(initializeBenchmarkWorkouts()).rejects.toThrow();
    expect(await AsyncStorage.getItem('@workouts')).toBe(raw);
    expect(await AsyncStorage.getItem(BENCHMARK_REVISION_KEY)).toBeNull();
  });

  it('only advances the revision after checking the written catalog', async () => {
    jest.mocked(AsyncStorage.setItem).mockResolvedValueOnce(undefined);
    await expect(initializeBenchmarkWorkouts()).rejects.toThrow('verification');
    expect(await AsyncStorage.getItem(BENCHMARK_REVISION_KEY)).toBeNull();
    await initializeBenchmarkWorkouts();
    expect(await loadWorkouts()).toHaveLength(244);
  });

  it('does not seed over failed reads or advance past failed writes', async () => {
    jest.spyOn(AsyncStorage, 'getItem').mockRejectedValueOnce(new Error('read'));
    await expect(initializeBenchmarkWorkouts()).rejects.toThrow('read');
    expect(await AsyncStorage.getItem('@workouts')).toBeNull();
    jest.spyOn(AsyncStorage, 'setItem').mockRejectedValueOnce(new Error('write'));
    await expect(initializeBenchmarkWorkouts()).rejects.toThrow('write');
    expect(await AsyncStorage.getItem(BENCHMARK_REVISION_KEY)).toBeNull();
  });

  it('retries interrupted upgrades by ID without duplicate templates', async () => {
    await AsyncStorage.setItem(BENCHMARKS_INITIALIZED_KEY, 'true');
    jest.mocked(AsyncStorage.setItem)
      .mockImplementationOnce(async (key, value) => { await AsyncStorage.multiSet([[key, value]]); })
      .mockRejectedValueOnce(new Error('marker'));
    await expect(initializeBenchmarkWorkouts()).rejects.toThrow('marker');
    expect(await loadWorkouts()).toHaveLength(230);
    await initializeBenchmarkWorkouts();
    expect(await loadWorkouts()).toHaveLength(230);
    expect(await AsyncStorage.getItem(BENCHMARK_REVISION_KEY)).toBe('2');
  });
});
