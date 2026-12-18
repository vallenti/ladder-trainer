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
jest.mock('react-native-gesture-handler', () => ({
  GestureDetector: 'GestureDetector',
  GestureHandlerRootView: 'GestureHandlerRootView',
  useNativeGesture: () => ({}),
  usePanGesture: (config: object) => config,
}));
jest.mock('expo-haptics', () => ({ selectionAsync: jest.fn().mockResolvedValue(undefined) }));
jest.mock('react-native-paper', () => ({
  useTheme: () => ({ colors: {} }),
  Appbar: { Header: 'Header', Action: 'Action', BackAction: 'BackAction', Content: 'Content' },
  Card: Object.assign(({ children, ...props }: React.PropsWithChildren<object>) =>
    require('react').createElement('Card', props, children), { Content: 'Content' }),
  Checkbox: Object.assign(() => null, { Android: 'Checkbox', Item: 'Item' }),
  Portal: () => null, Dialog: { Title: 'Title', Actions: 'Actions', Content: 'Content' },
  Text: 'Text', Button: 'Button', TextInput: 'TextInput', Divider: 'Divider', Chip: 'Chip', IconButton: 'IconButton', Snackbar: 'Snackbar',
}));
jest.mock('@expo/vector-icons', () => ({ MaterialCommunityIcons: 'Icon' }));
jest.mock('../src/constants/theme', () => ({ spacing: {}, borderRadius: {} }));
jest.mock('../src/store/exerciseStore', () => ({
  useExerciseStore: () => ({ addExerciseIfNotExists: jest.fn() }),
}));
jest.mock('../src/components/ExerciseInput', () => (props: { dragHandle?: React.ReactNode }) =>
  require('react').createElement('ExerciseInput', props, props.dragHandle));
jest.mock('../src/components/EmomIntervalInput', () => 'EmomIntervalInput');
jest.mock('../src/components/NumberStepper', () => 'NumberStepper');

const library = generateBenchmarkWorkouts();
let editor: ReturnType<typeof createRoot>;

beforeEach(async () => {
  await AsyncStorage.clear();
  mockRoute.params = { workoutId: '' };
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
const button = (label: string) => editor.container.queryAll(node => node.type === 'Button' && node.props.children === label)[0];
const icon = (label: string) => editor.container.queryAll(node => node.type === 'IconButton' && node.props.accessibilityLabel === label)[0];
const undo = () => editor.container.queryAll(node => node.type === 'Snackbar')[0].props.action.onPress();

it('duplicates and drags exercise cards while creating a workout', async () => {
  useWorkoutStore.setState({ workouts: [] });
  await act(async () => editor.render(<CreateEditWorkoutScreen />));
  const [ascending] = editor.container.queryAll(node => node.type === 'Card' && typeof node.props.onPress === 'function');
  await act(async () => ascending.props.onPress());
  await act(async () => button('Next: Configure Workout').props.onPress());
  await act(async () => rows()[0].props.onChange({ ...rows()[0].props.exercise, name: 'Air Squats' }));
  await act(async () => rows()[0].props.onDuplicate());
  await act(async () => rows()[1].props.onChange({ ...rows()[1].props.exercise, name: 'Pull-ups' }));

  const sortable = editor.container.queryAll(node => node.props.testID === 'workout-reorder-row');
  const [pan] = editor.container.queryAll(node => node.type === 'GestureDetector' && node.props.gesture.onActivate);
  await act(async () => {
    sortable.forEach((row, index) => row.props.onLayout({ nativeEvent: { layout: { y: index * 100, height: 100 } } }));
    pan.props.gesture.onActivate({ absoluteY: 40 });
    pan.props.gesture.onUpdate({ absoluteY: 160, translationY: 120 });
    pan.props.gesture.onDeactivate({ canceled: true });
  });
  expect(rows()[0].props.exercise.name).toBe('Air Squats');
  await act(async () => {
    pan.props.gesture.onActivate({ absoluteY: 40 });
    pan.props.gesture.onUpdate({ absoluteY: 160, translationY: 120 });
    pan.props.gesture.onDeactivate({ canceled: false });
  });
  const [save] = editor.container.queryAll(node => node.type === 'Action' && node.props.icon === 'check');
  await act(async () => { await save.props.onPress(); });
  const [saved] = await loadWorkouts();
  expect(saved.exercises.map(exercise => [exercise.name, exercise.position])).toEqual([['Pull-ups', 1], ['Air Squats', 2]]);
});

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
  expect(rows()[0].props.duplicateDisabled).toBe(true);
  await act(async () => rows()[0].props.onDuplicate());
  expect(rows()).toHaveLength(40);
  await act(async () => rows()[39].props.onDelete());
  expect(addButtons()).toHaveLength(1);
});

it('duplicates prescriptions independently and undoes by ID after a move', async () => {
  await open('Mixed Signals');
  const first = {
    ...rows()[0].props.exercise,
    direction: 'ascending',
    startingAmount: 30,
    stepSize: 10,
    measurement: { type: 'distance', displayUnit: 'm' },
    load: { valueKg: 20, displayUnit: 'kg' },
    workRule: 'individual',
  };
  await act(async () => rows()[0].props.onChange(first));
  await act(async () => rows()[0].props.onDuplicate());
  const duplicate = rows()[1].props.exercise;
  expect(duplicate).toEqual({ ...first, position: 2 });
  expect(duplicate.measurement).not.toBe(first.measurement);
  expect(duplicate.load).not.toBe(first.load);

  await act(async () => rows()[1].props.onChange({ ...duplicate, startingAmount: 50 }));
  await act(async () => rows()[1].props.onMoveDown());
  expect(rows()[0].props.exercise.startingAmount).toBe(30);
  expect(rows()[2].props.exercise.startingAmount).toBe(50);
  await act(async () => undo());
  expect(rows().map(row => row.props.exercise.position)).toEqual([1, 2, 3]);
  expect(rows().some(row => row.props.exercise.startingAmount === 50)).toBe(false);
  const removed = rows()[1].props.exercise;
  await act(async () => rows()[1].props.onDelete());
  await act(async () => undo());
  expect(rows()[1].props.exercise).toEqual(removed);
});

it('cancels a compact reorder, then applies and saves a Christmas ladder reorder', async () => {
  await open('Christmas Sprint');
  expect(rows()[0].props.duplicateDisabled).toBe(true);
  await act(async () => button('Reorder').props.onPress());
  await act(async () => icon('Move Burpees, position 1 down').props.onPress());
  expect(rows()[0].props.exercise.name).toBe('Burpees');
  await act(async () => button('Cancel').props.onPress());
  expect(rows()[0].props.exercise.name).toBe('Burpees');
  await act(async () => button('Reorder').props.onPress());
  await act(async () => icon('Move Burpees, position 1 down').props.onPress());
  await act(async () => button('Done').props.onPress());
  expect(rows().slice(0, 2).map(row => row.props.exercise.name)).toEqual(['Thrusters', 'Burpees']);
  const [save] = editor.container.queryAll(node => node.type === 'Action' && node.props.icon === 'check');
  await act(async () => { await save.props.onPress(); });
  const [saved] = await loadWorkouts();
  expect(saved.exercises.map(exercise => exercise.position)).toEqual([1, 2, 3, 4, 5]);
  expect(saved.exercises[1].name).toBe('Burpees');
});

it('reorders and duplicates whole EMOM intervals with independent positions', async () => {
  const base = library.find(w => w.name === 'Cindy')!;
  const exercise = { ...base.exercises[0], amountPerRound: 5 };
  useWorkoutStore.setState({ workouts: [{
    ...base, ladderType: 'emom', emomCycles: 2, intervalSeconds: 60,
    emomIntervals: [
      { id: 'work', type: 'work', position: 1, exercises: [exercise] },
      { id: 'rest', type: 'rest', position: 2, exercises: [] },
    ],
  }] });
  mockRoute.params.workoutId = base.id;
  await act(async () => editor.render(<CreateEditWorkoutScreen />));
  const intervals = () => editor.container.queryAll(node => node.type === 'EmomIntervalInput');
  await act(async () => intervals()[0].props.onDuplicate());
  expect(intervals()[1].props.interval.id).not.toBe('work');
  expect(intervals()[1].props.interval.exercises[0]).toEqual({ ...exercise, position: 2 });
  await act(async () => intervals()[2].props.onDuplicate());
  await act(async () => undo());
  await act(async () => button('Reorder').props.onPress());
  await act(async () => icon('Move Rest, position 3 up').props.onPress());
  await act(async () => button('Done').props.onPress());
  const [save] = editor.container.queryAll(node => node.type === 'Action' && node.props.icon === 'check');
  await act(async () => { await save.props.onPress(); });
  const [saved] = await loadWorkouts();
  expect(saved.emomIntervals?.map(interval => [interval.type, interval.position])).toEqual([['work', 1], ['rest', 2], ['work', 3]]);
  expect(saved.exercises.map(item => item.position)).toEqual([1, 2]);
  expect(saved.maxRounds).toBe(6);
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
