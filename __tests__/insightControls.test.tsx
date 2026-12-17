import React, { act } from 'react';
import { createRoot } from 'test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import AthleteProfile from '../src/components/AthleteProfile';
import WorkoutInsights from '../src/components/WorkoutInsights';
import WorkoutDetailsScreen from '../src/screens/workouts/WorkoutDetailsScreen';
import { useSettingsStore } from '../src/store/settingsStore';
import { useWorkoutHistoryStore } from '../src/store/workoutHistoryStore';
import { useWorkoutStore } from '../src/store/workoutStore';
import { generateBenchmarkWorkouts } from '../src/constants/benchmarkWorkouts';
import type { Workout } from '../src/types';

const mockRoute = { params: { workoutId: 'linda' } };
jest.mock('react-native/Libraries/Components/Pressable/Pressable', () => ({ default: 'Pressable' }));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({}), useRoute: () => mockRoute,
}));
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);
jest.mock('../src/constants/theme', () => ({ spacing: {} }));
jest.mock('react-native-paper', () => ({
  useTheme: () => ({ colors: {} }),
  Appbar: { Header: 'Header', Action: 'Action', BackAction: 'BackAction', Content: 'Content' },
  Card: Object.assign(({ children }: React.PropsWithChildren) => children, { Content: 'Content' }),
  Portal: () => null, Dialog: { Title: 'Title', Actions: 'Actions', Content: 'Content' },
  Text: 'Text', Button: 'Button', Divider: 'Divider', Chip: 'Chip',
  TextInput: Object.assign((props: object) => require('react').createElement('Input', props), { Affix: 'Affix' }),
}));

let root: ReturnType<typeof createRoot>;
const inputs = () => root.container.queryAll(node => node.type === 'Input');
const button = (label: string) => root.container.queryAll(node => node.type === 'Button' && node.props.children === label)[0];
async function press(label: string) {
  await act(async () => { await button(label).props.onPress(); });
}

beforeEach(async () => {
  root = createRoot();
  await AsyncStorage.clear();
  useSettingsStore.setState({ bodyweightKg: undefined, profileStatus: 'ready', preferredWeightUnit: 'kg' });
  const linda = generateBenchmarkWorkouts().find(w => w.name === 'Linda')!;
  useWorkoutStore.setState({ workouts: [{ ...linda, id: 'linda' }] });
});

afterEach(async () => {
  await act(async () => root.unmount());
  jest.restoreAllMocks();
});

it('saves in Settings, prefills Linda and keeps temporary edits out of the profile', async () => {
  await act(async () => root.render(<AthleteProfile />));
  await act(async () => inputs()[0].props.onChangeText('80'));
  await press('Save to profile');
  await act(async () => root.render(<WorkoutDetailsScreen />));
  expect(inputs().map(input => input.props.value)).toEqual(['80', '120', '80', '60']);
  await act(async () => inputs()[0].props.onChangeText('90'));
  expect(inputs()[1].props.value).toBe('135');
  await press('kg');
  expect(inputs()[0].props.value).toBe('198.42');
  expect(useSettingsStore.getState().bodyweightKg).toBe(80);
  await act(async () => root.render(<AthleteProfile />));
  expect(inputs()[0].props.value).toBe('80');
  await press('Clear bodyweight');
  expect(inputs()[0].props.value).toBe('');
  expect(await AsyncStorage.getItem('@workout_bodyweight')).toBeNull();
});

it('does not replace a manual override when the saved profile arrives late', async () => {
  await act(async () => root.render(<WorkoutDetailsScreen />));
  await act(async () => inputs()[1].props.onChangeText('110'));
  await act(async () => useSettingsStore.setState({ bodyweightKg: 80 }));
  expect(inputs()[1].props.value).toBe('110');
});

function Result() {
  const workout = useWorkoutHistoryStore(state => state.workoutHistory[0]);
  return <WorkoutInsights workout={workout} />;
}

it('rates the session, retries on storage failure and clears a previous rating', async () => {
  const w: Workout = {
    id: '1', templateId: 't', templateName: 'Test', exercises: [], maxRounds: 1, rounds: [],
    startTime: new Date(), status: 'completed', totalTime: 1230, sessionSeconds: 1200, ladderType: 'forreps',
    restPeriodSeconds: 0, currentRoundIndex: 0,
  };
  useWorkoutHistoryStore.setState({ workoutHistory: [w] });
  await act(async () => root.render(<Result />));
  await press('Rate effort');
  const rate = async () => {
    const item = root.container.queryAll(node => node.props.accessibilityLabel === 'Effort 8 of 10')[0];
    await act(async () => { await item.props.onPress(); });
  };
  jest.spyOn(console, 'error').mockImplementation(() => undefined);
  jest.mocked(AsyncStorage.setItem).mockRejectedValueOnce(new Error('full'));
  await rate();
  expect(root.container.queryAll(node => node.type === 'Text' && node.props.children === 'Could not save your rating. Try again.')).toHaveLength(1);
  await rate();
  expect(root.container.queryAll(node => node.type === 'Text' && node.props.children === '160')).toHaveLength(1);
  await press('Edit');
  await press('Clear rating');
  expect(useWorkoutHistoryStore.getState().workoutHistory[0].sessionRpe).toBeUndefined();
});

it.each([
  ['Justin', ['80', '80']], ['Miron', ['60', '120']], ['Ned', ['80']],
  ['Sham', ['80']], ['Zeus', ['80']], ['Lyla', ['80']], ['Owen', ['80']],
  ['Otis', ['120', '60', '120']], ['Martin', ['80']],
] as const)('uses the profile for %s before starting', async (name, expected) => {
  const benchmark = generateBenchmarkWorkouts().find(w => w.name === name)!;
  useWorkoutStore.setState({ workouts: [{ ...benchmark, id: mockRoute.params.workoutId }] });
  await useSettingsStore.getState().saveBodyweight(80);
  await act(async () => root.render(<WorkoutDetailsScreen />));
  expect(inputs().map(input => input.props.value)).toEqual(['80', ...expected]);
});

it('calculates from saved kg before display rounding and respects temporary changes', async () => {
  useSettingsStore.setState({ bodyweightKg: 80, preferredWeightUnit: 'lb' });
  await act(async () => root.render(<WorkoutDetailsScreen />));
  expect(inputs()[0].props.value).toBe('176.37');
  expect(inputs()[1].props.value).toBe('264.55');
  await press('lb');
  expect(inputs()[1].props.value).toBe('120');
  await act(async () => inputs()[0].props.onChangeText('70,5'));
  expect(inputs()[1].props.value).toBe('105.75');
  expect(useSettingsStore.getState().bodyweightKg).toBe(80);
});
