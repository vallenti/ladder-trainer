import WorkoutDetailsScreen from '../src/screens/workouts/WorkoutDetailsScreen';
import React, { act } from 'react';
import { createRoot } from 'test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import CreateEditWorkoutScreen from '../src/screens/workouts/CreateEditWorkoutScreen';
import { generateBenchmarkWorkouts } from '../src/constants/benchmarkWorkouts';
import { useWorkoutStore } from '../src/store/workoutStore';
import { loadWorkouts } from '../src/utils/storage';

const mockNavigate = jest.fn();
const mockRoute: { params: { workoutId: string; copyId?: string; variant?: string } } = { params: { workoutId: '' } };
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ goBack: jest.fn(), navigate: mockNavigate }),
  useRoute: () => mockRoute,
}));
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);
jest.mock('react-native-paper', () => ({
  useTheme: () => ({ colors: {} }),
  Appbar: { Header: 'Header', Action: 'Action', BackAction: 'BackAction', Content: 'Content' },
  Card: Object.assign(({ children }: React.PropsWithChildren) => children, { Content: 'Content' }),
  Checkbox: Object.assign(() => null, { Android: 'Checkbox', Item: 'Item' }),
  Portal: () => null, Dialog: { Title: 'Title', Actions: 'Actions', Content: 'Content' },
  Text: 'Text', Button: 'Button', TextInput: 'TextInput', Divider: 'Divider', Chip: 'Chip', IconButton: 'IconButton',
}));
jest.mock('@expo/vector-icons', () => ({ MaterialCommunityIcons: 'Icon' }));
jest.mock('../src/constants/theme', () => ({ spacing: {}, borderRadius: {} }));
jest.mock('../src/store/exerciseStore', () => ({
  useExerciseStore: () => ({ addExerciseIfNotExists: jest.fn() }),
}));
jest.mock('../src/components/ExerciseInput', () => 'ExerciseInput');
jest.mock('../src/components/EmomIntervalInput', () => 'EmomIntervalInput');
jest.mock('../src/components/NumberStepper', () => 'NumberStepper');

const library = generateBenchmarkWorkouts(2);
let editor: ReturnType<typeof createRoot>;

beforeEach(async () => {
  await AsyncStorage.clear();
  editor = createRoot();
});

afterEach(async () => { await act(async () => editor.unmount()); });

async function open(name: string, count?: number) {
  const workout = library.find(template => template.name === name)!;
  const exercises = workout.exercises.slice(0, count);
  useWorkoutStore.setState({ workouts: [{ ...workout, exercises }] });
  mockRoute.params.workoutId = workout.id;
  await act(async () => editor.render(<CreateEditWorkoutScreen />));
}

const rows = () => editor.container.queryAll(node => node.type === 'ExerciseInput');
const addButtons = () => editor.container.queryAll(node => node.type === 'Button' && node.props.children === 'Add Exercise');

it('adds and saves a 14-entry fixed round, with repeated sprints reindexed after deletion', async () => {
  await open('Crain', 12);
  await act(async () => addButtons()[0].props.onPress());
  expect(rows()).toHaveLength(13);
  await act(async () => addButtons()[0].props.onPress());
  expect(rows()).toHaveLength(14);
  await act(async () => {
    rows()[12].props.onChange({ ...rows()[12].props.exercise, name: 'Pull-ups', amountPerRound: 34 });
  });
  await act(async () => {
    rows()[13].props.onChange({
      ...rows()[13].props.exercise, name: 'Sprint', amountPerRound: 50, measurement: { type: 'custom', unit: 'yd' },
    });
  });
  await act(async () => rows()[12].props.onMoveUp());
  expect(rows()[11].props.exercise.name).toBe('Pull-ups');
  await act(async () => rows()[12].props.onDelete());
  expect(rows().map(row => row.props.exercise.position)).toEqual(Array.from({ length: 13 }, (_, i) => i + 1));
  const [save] = editor.container.queryAll(node => node.type === 'Action' && node.props.icon === 'check');
  await act(async () => { await save.props.onPress(); });
  const [saved] = await loadWorkouts();
  expect(saved.maxRounds).toBe(2);
  expect(saved.exercises).toHaveLength(13);
  expect(saved.exercises[12]).toMatchObject({ name: 'Sprint', amountPerRound: 50, position: 13 });
});

it('opens a 37-station chipper and hides Add Exercise at 40', async () => {
  await open('TPT9000');
  expect(rows()).toHaveLength(37);
  for (let count = 38; count <= 40; count++) {
    await act(async () => addButtons()[0].props.onPress());
    expect(rows()).toHaveLength(count);
  }
  expect(addButtons()).toHaveLength(0);
  await act(async () => rows()[39].props.onDelete());
  expect(addButtons()).toHaveLength(1);
});

it('copies a variant without resetting its round count or changing the benchmark', async () => {
  const base = library.find(w => w.name === 'Murph')!;
  useWorkoutStore.setState({ workouts: [base] });
  mockRoute.params = { workoutId: '', copyId: base.id, variant: '10 rounds' };
  await act(async () => editor.render(<CreateEditWorkoutScreen />));
  const [save] = editor.container.queryAll(node => node.type === 'Action' && node.props.icon === 'check');
  await act(async () => { await save.props.onPress(); });
  const saved = await loadWorkouts();
  expect(saved.find(w => w.id === base.id)?.maxRounds).toBe(20);
  const copy = saved.find(w => w.source === 'user')!;
  expect(copy).toMatchObject({ maxRounds: 10, isBenchmark: false, hasBuyInOut: true });
  expect(copy.exercises.map(ex => ex.amountPerRound)).toEqual([10, 20, 30]);
});

it('requires valid equipment setup before countdown and leaves Linda unchanged', async () => {
  const base = library.find(w => w.name === 'Linda')!;
  useWorkoutStore.setState({ workouts: [base] });
  mockRoute.params = { workoutId: base.id };
  await act(async () => editor.render(<WorkoutDetailsScreen />));
  const start = () => editor.container.queryAll(node => node.type === 'Button' && node.props.icon === 'play')[0];
  expect(start().props.disabled).toBe(true);
  const fields = () => editor.container.queryAll(node => node.type === 'TextInput');
  await act(async () => fields()[0].props.onChangeText('80'));
  expect(fields().map(field => field.props.value)).toEqual(['80', '120', '80', '60']);
  await act(async () => fields()[1].props.onChangeText('115'));
  expect(start().props.disabled).toBe(false);
  await act(async () => start().props.onPress());
  const [route, params] = mockNavigate.mock.calls.at(-1)!;
  expect(route).toBe('Countdown');
  expect(params.prepared.exercises[0].load.valueKg).toBe(115);
  expect(base.exercises[0].load).toBeUndefined();
});
