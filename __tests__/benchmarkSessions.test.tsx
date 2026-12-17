import React, { act } from 'react';
import { createRoot } from 'test-renderer';
import { generateBenchmarkWorkouts } from '../src/constants/benchmarkWorkouts';
import ActiveWorkoutScreen from '../src/screens/workouts/ActiveWorkoutScreen';
import RestScreen from '../src/screens/workouts/RestScreen';
import { useActiveWorkoutStore } from '../src/store/activeWorkoutStore';
import { useWorkoutHistoryStore } from '../src/store/workoutHistoryStore';
import { getWorkoutResult } from '../src/utils/workoutAmounts';
import type { RootStackScreenProps } from '../src/types/navigation';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);
jest.mock('expo-haptics', () => ({ notificationAsync: async () => {}, NotificationFeedbackType: { Success: 1 } }));
jest.mock('../src/utils/soundUtils', () => ({ playSuccessSound: jest.fn(), playShortBeep: jest.fn(), playLongBeep: jest.fn() }));
jest.mock('../src/constants/theme', () => ({ spacing: {} }));
jest.mock('react-native-paper', () => ({
  useTheme: () => ({ colors: {} }),
  Text: 'Text', IconButton: 'IconButton', Button: 'Button', Chip: 'Chip', ProgressBar: 'ProgressBar',
  Portal: () => null, Dialog: { Title: 'Title', Actions: 'Actions', Content: 'Content' },
  Card: Object.assign(({ children }: React.PropsWithChildren) => children, { Content: 'Content' }),
}));

const library = generateBenchmarkWorkouts();
const navigation = { isFocused: () => true, navigate: jest.fn(), replace: jest.fn(), goBack: jest.fn() };
const store = useActiveWorkoutStore.getState;
let root: ReturnType<typeof createRoot>;

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  root = createRoot();
  useWorkoutHistoryStore.setState({ workoutHistory: [] });
});

afterEach(async () => {
  await act(async () => root.unmount());
  jest.useRealTimers();
});

async function start(name: string) {
  store().startWorkout(library.find(w => w.name === name)!);
  const props = { navigation, route: { params: { workoutId: store().activeWorkout!.id } } };
  await act(async () => root.render(<ActiveWorkoutScreen {...props as unknown as RootStackScreenProps<'ActiveWorkout'>} />));
}

async function press(label: string) {
  const buttons = root.container.queryAll(node => node.type === 'Button' && node.props.children === label);
  expect(buttons).toHaveLength(1);
  await act(async () => { await buttons[0].props.onPress(); });
}

async function transition(nextPhase: 'main' | 'buyout') {
  const params = { workoutId: store().activeWorkout!.id, restDuration: 120, nextPhase };
  expect(navigation.navigate).toHaveBeenLastCalledWith('Rest', params);
  const props = { navigation, route: { params } };
  const rest = createRoot();
  await act(async () => rest.render(<RestScreen {...props as unknown as RootStackScreenProps<'Rest'>} />));
  const [skip] = rest.container.queryAll(node => node.type === 'Button' && node.props.children === 'Skip Rest');
  if (nextPhase === 'main') {
    await act(async () => { skip.props.onPress(); });
  } else {
    for (let second = 0; second < 119; second++) {
      await act(async () => { jest.advanceTimersByTime(1000); });
    }
    expect(navigation.goBack).toHaveBeenCalledTimes(1);
    await act(async () => { jest.advanceTimersByTime(1000); });
  }
  expect(navigation.goBack).toHaveBeenCalledTimes(nextPhase === 'main' ? 1 : 2);
  await act(async () => rest.unmount());
}

it('runs both Hidalgo transitions, with a skipped rest and a full rest', async () => {
  await start('Hidalgo');
  await press('Complete Buy In');
  await transition('main');
  for (let i = 0; i < 5; i++) {
    expect(store().activeWorkout!.currentRoundIndex).toBe(i);
    await press(i < 4 ? 'Complete Round' : 'Complete Final Round');
  }
  await transition('buyout');
  await press('Complete Buy Out & Finish');
  const [workout] = useWorkoutHistoryStore.getState().workoutHistory;
  expect(workout.rounds.map(r => r.kind)).toEqual(['buy-in', 'main', 'main', 'main', 'main', 'main', 'buy-out']);
  expect(getWorkoutResult(workout).entries.map(e => e.amount)).toEqual([2,20,20,20,20,20,2]);
  expect(workout.rounds.at(-1)?.duration).toBe(0);
}, 45000); // Render the live timer and rest screen together for all 120 ticks.

it.each([0, 2])('ends Mary once at the cap after %i completed rounds', async rounds => {
  await start('Mary');
  for (let i = 0; i < rounds; i++) await press('Complete Round');
  const id = store().activeWorkout!.id;
  jest.setSystemTime(Date.now() + 1200000 - 100);
  await act(async () => { jest.advanceTimersByTime(100); });
  expect(navigation.replace).toHaveBeenCalledWith('WorkoutComplete', { workoutId: id, showPartialRoundInput: true });
  const sessions = useWorkoutHistoryStore.getState().workoutHistory;
  expect(sessions).toHaveLength(1);
  expect(getWorkoutResult(sessions[0])).toMatchObject({ completedRounds: rounds, partialRound: true });
});

it('resumes TPT9000 at station 37 and saves all stations with one elapsed time', async () => {
  await start('TPT9000');
  await act(async () => {
    for (let i = 0; i < 36; i++) {
      jest.setSystemTime(Date.now() + 1000);
      store().completeRound();
      store().startNextRound();
    }
    await store().pauseWorkout(36, 0);
    expect(await store().loadPausedWorkout()).toBe(true);
    store().resumeWorkout();
  });
  const [stationTitle] = root.container.queryAll(node =>
    node.type === 'Text' && node.children.join('') === 'Station 37 of 37');
  expect(stationTitle).toBeDefined();
  jest.setSystemTime(Date.now() + 1000);
  await press('Finish Workout');
  await useWorkoutHistoryStore.getState().loadHistory();
  const [workout] = useWorkoutHistoryStore.getState().workoutHistory;
  expect(workout.totalTime).toBe(37);
  expect(workout.rounds.map(round => round.roundNumber)).toEqual(Array.from({ length: 37 }, (_, i) => i + 1));
  const result = getWorkoutResult(workout);
  expect(result.entries).toHaveLength(37);
  expect(result.totalDistance).toBe('1 km');
});

it('ends Laura with one partner score after 21 minutes', async () => {
  await start('Laura');
  await press('Complete Round');
  jest.setSystemTime(Date.now() + 1260000 - 100);
  await act(async () => { jest.advanceTimersByTime(100); });
  const sessions = useWorkoutHistoryStore.getState().workoutHistory;
  expect(sessions).toHaveLength(1);
  expect(sessions[0]).toMatchObject({ participation: 'partner', templateName: expect.stringContaining('Partner score') });
  expect(getWorkoutResult(sessions[0]).entries.map(e => e.amount)).toEqual([30, 20, 10]);
});
