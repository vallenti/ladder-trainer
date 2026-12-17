import AsyncStorage from '@react-native-async-storage/async-storage';
import { generateBenchmarkWorkouts } from '../src/constants/benchmarkWorkouts';
import { useActiveWorkoutStore } from '../src/store/activeWorkoutStore';
import { useSettingsStore } from '../src/store/settingsStore';
import { useWorkoutHistoryStore } from '../src/store/workoutHistoryStore';
import type { Workout } from '../src/types';
import { bodyweightText, parseBodyweight } from '../src/utils/weight';
import { getWorkoutInsights, sessionDuration } from '../src/utils/workoutInsights';
import { prepareSession } from '../src/utils/workoutSetup';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

const active = useActiveWorkoutStore.getState;
const history = useWorkoutHistoryStore.getState;
const settings = useSettingsStore.getState;
const catalog = generateBenchmarkWorkouts();
const benchmark = (name: string) => catalog.find(t => t.name === name)!;

function session(name: string, rounds: number, seconds: number, override?: string): Workout {
  const prepared = prepareSession(benchmark(name), {
    bodyweight: '80', unit: 'kg', increment: 0.01, overrides: override ? { 1: override } : {},
  })!;
  active().startWorkout(prepared);
  const w = active().activeWorkout!;
  return {
    ...w, id: 'today', startTime: new Date(5000), status: 'completed', totalTime: seconds, sessionSeconds: seconds,
    rounds: Array.from({ length: rounds }, (_, i) => ({ roundNumber: i + 1, duration: seconds / rounds, startTime: new Date() })),
  };
}

function cindy(): Workout {
  const w = session('Cindy', 12, 1200);
  w.rounds.push({ kind: 'partial', roundNumber: 13, duration: 10, startTime: new Date() });
  w.exercises = w.exercises.map((ex, i) => ({ ...ex, partialAmount: [5, 5, 0][i] }));
  return { ...w, sessionRpe: 8 };
}

beforeEach(async () => {
  await AsyncStorage.clear();
  useWorkoutHistoryStore.setState({ workoutHistory: [] });
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

it('reads legacy bodyweight, keeps kg canonical and clears only the profile', async () => {
  const key = '@workout_bodyweight';
  const raw = JSON.stringify({ bodyweight: '175,5', unit: 'lb' });
  await AsyncStorage.setItem(key, raw);
  await settings().loadBodyweight();
  expect(bodyweightText(settings().bodyweightKg, 'lb')).toBe('175.5');
  expect(await AsyncStorage.getItem(key)).toBe(raw);
  await settings().saveBodyweight(parseBodyweight('80,25', 'kg'));
  expect(JSON.parse((await AsyncStorage.getItem(key))!)).toEqual({ version: 1, bodyweightKg: 80.25 });
  await settings().setPreferredWeightUnit('lb');
  expect(bodyweightText(settings().bodyweightKg, 'lb')).toBe('176.92');
  await settings().saveBodyweight(undefined);
  expect(await AsyncStorage.getItem(key)).toBeNull();
  expect(settings().preferredWeightUnit).toBe('lb');
});

it('recovers from invalid profile data and keeps the last saved value on write failure', async () => {
  for (const raw of ['{', '{"version":2,"bodyweightKg":50}', '{"bodyweight":"-1","unit":"kg"}']) {
    await AsyncStorage.setItem('@workout_bodyweight', raw);
    await settings().loadBodyweight();
    expect(settings().bodyweightKg).toBeUndefined();
    expect(settings().profileStatus).toBe('error');
  }
  await settings().saveBodyweight(80);
  jest.mocked(AsyncStorage.setItem).mockRejectedValueOnce(new Error('full'));
  await expect(settings().saveBodyweight(85)).rejects.toThrow();
  expect(settings().bodyweightKg).toBe(80);
  for (const value of ['0', 'NaN', '-8', '1e2', '8.234']) expect(parseBodyweight(value, 'kg')).toBeUndefined();
});

it('uses resolved lifts and only compares identical completed prescriptions', () => {
  const w = session('Linda', 10, 800);
  const old = { ...w, id: 'old', startTime: new Date(1), sessionSeconds: 830 };
  const changed = session('Linda', 10, 800, '110');
  expect(getWorkoutInsights(w, [old])).toMatchObject({
    reps: 165, volumeKg: 14300, comparison: { kind: 'seconds', difference: 30 },
  });
  expect(getWorkoutInsights(changed, [old])).toMatchObject({ volumeKg: 13750, comparison: undefined });
  for (const patch of [{ templateId: 'other' }, { variant: 'Other' }, { sessionSeconds: undefined },
    { restPeriodSeconds: 5 }, { rounds: [] }, { templateId: undefined }, { startTime: new Date(9999) }]) {
    expect(getWorkoutInsights(w, [{ ...old, ...patch }]).comparison).toBeUndefined();
  }
});

it('compares Cindy to the latest earlier match including saved partial reps', () => {
  const w = cindy();
  const old = { ...w, startTime: new Date(100), id: 'old', rounds: w.rounds.slice(1),
    exercises: w.exercises.map((ex, i) => ({ ...ex, partialAmount: [5, 10, 5][i] })) };
  const historyList = [w, { ...old, startTime: new Date(2), sessionRpe: 5 }, old];
  expect(getWorkoutInsights(w, historyList)).toMatchObject({
    reps: 370, volumeKg: 0, repsPerMinute: 18.5, trainingLoad: 160,
    amrapScore: { rounds: 12, extraReps: 10 },
    comparison: { kind: 'reps', difference: 20, sameEffort: true },
  });
  expect(getWorkoutInsights({ ...w, timeCap: 900 }, historyList).comparison).toBeUndefined();
  const pending = { ...w, exercises: w.exercises.map(ex => ({ ...ex, partialAmount: undefined })) };
  expect(getWorkoutInsights(pending, [old])).toMatchObject({
    reps: 360, provisional: true, repsPerMinute: undefined, comparison: undefined,
  });
  expect(getWorkoutInsights(w, [{ ...pending, id: 'old', startTime: new Date(1) }]).comparison).toBeUndefined();
});

it('separates mixed measurements and bookends and omits group and EMOM output', () => {
  const w = session('Linda', 10, 800);
  const bookend = { ...w.exercises[0], position: 0, amountPerRound: 2 };
  const mixed = { ...w, hasBuyInOut: true, buyInCompleted: true, buyOutCompleted: true, buyInOutExercise: bookend };
  expect(getWorkoutInsights(mixed, [])).toMatchObject({ reps: 169, volumeKg: 14780 });
  expect(getWorkoutInsights({ ...mixed, buyInOutExercise: { ...bookend, measurement: { type: 'calories' } } }, []))
    .toMatchObject({ reps: 165, volumeKg: 14300, repsPerMinute: undefined });
  expect(getWorkoutInsights({ ...w, participation: 'partner' }, [])).toMatchObject({ reps: undefined, volumeKg: 0 });
  const emom = { ...w, ladderType: 'emom' as const, intervalSeconds: 60, emomIntervals: [] };
  expect(getWorkoutInsights(emom, []).reps).toBeUndefined();
  expect(sessionDuration(emom, 635)).toBe(600);
  expect(getWorkoutInsights({ ...w, sessionSeconds: 0, sessionRpe: 4 }, []).trainingLoad).toBeUndefined();
});

it('excludes pauses, including restored and rest pauses, and counts actual rest once', async () => {
  jest.useFakeTimers();
  active().startWorkout(benchmark('Linda'));
  jest.advanceTimersByTime(6000);
  await active().pauseWorkout(6, 0);
  jest.advanceTimersByTime(120000);
  await active().loadPausedWorkout();
  active().resumeWorkout();
  jest.advanceTimersByTime(4000);
  active().completeRound();
  jest.advanceTimersByTime(3000);
  await active().pauseWorkout(13, 120);
  jest.advanceTimersByTime(5000);
  active().resumeWorkout(true);
  expect(active().activeWorkout!.currentRoundIndex).toBe(0);
  active().startNextRound();
  jest.advanceTimersByTime(2000);
  await active().completeWorkout();
  const [w] = history().workoutHistory;
  expect(w).toMatchObject({ sessionSeconds: 15, totalTime: 140, templateId: benchmark('Linda').id });
  expect(w.rounds[0].duration).toBe(10);
  expect(sessionDuration(cindy(), 1200.09)).toBe(1200);
});

it('serializes simultaneous rating and partial updates and supports zero, clear and retry', async () => {
  const w = cindy();
  await history().addWorkout(w);
  const updated = w.exercises.map(ex => ({ ...ex, partialAmount: 0 }));
  await Promise.all([history().saveSessionRpe(w.id, 0), history().savePartialRoundAmounts(w.id, updated)]);
  await history().loadHistory();
  expect(getWorkoutInsights(history().workoutHistory[0], [])).toMatchObject({ reps: 360, trainingLoad: 0 });
  await expect(history().saveSessionRpe(w.id, 11)).rejects.toThrow();
  jest.spyOn(console, 'error').mockImplementation(() => undefined);
  jest.mocked(AsyncStorage.setItem).mockRejectedValueOnce(new Error('full'));
  await expect(history().saveSessionRpe(w.id, 5)).rejects.toThrow();
  expect(history().workoutHistory[0].sessionRpe).toBe(0);
  await history().saveSessionRpe(w.id, undefined);
  await history().loadHistory();
  expect(history().workoutHistory[0].sessionRpe).toBeUndefined();
  expect(await AsyncStorage.getItem('@workout_history')).not.toContain('bodyweightKg');
});

it('keeps old results and drops invalid insight fields', async () => {
  await AsyncStorage.setItem('@workout_history', JSON.stringify([{ ...cindy(), sessionRpe: '0', sessionSeconds: -2, templateId: 99 }]));
  await history().loadHistory();
  const [w] = history().workoutHistory;
  expect(w.sessionRpe).toBeUndefined();
  expect(w.templateId).toBeUndefined();
  expect(getWorkoutInsights(w, [])).toMatchObject({ reps: 370, trainingLoad: undefined, repsPerMinute: undefined });
});
