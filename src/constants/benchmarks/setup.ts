import type { Variant, WorkRule } from '../../types';
import { amrap, CatalogEntry, chipper, descending, movement, rounds, target as t } from './prescriptions';

type Schedule = Variant['schedule'];
function entry(name: string, schedule: Schedule, variant?: string, variants?: Variant[]): CatalogEntry {
  const slug = name.toLowerCase().replace(/ /g, '-');
  const group = name === 'Linda' || name === 'Lyla' ? 'girl' : 'hero';
  return {
    key: group + '_' + slug.replace(/-/g, '_'), name,
    url: 'https://www.crossfit.com/benchmark/' + slug,
    schedule: { ...schedule, variant, variants },
  };
}

function group(schedule: Schedule, instructions = '', rules: WorkRule[] = [], team = false): Schedule {
  return {
    ...schedule, participation: team ? 'team' : 'partner',
    instructions: (team ? 'Teams of three. ' : '') + instructions,
    exercises: schedule.exercises.map((ex, i) => ({ ...ex, workRule: rules[i] ?? 'shared' })),
    buyInOutExercise: schedule.buyInOutExercise && { ...schedule.buyInOutExercise, workRule: 'shared' },
  };
}

const otis = amrap(15, [t(1, 'Back Squat'), t(1, 'Shoulder Press'), t(1, 'Deadlift')]);
otis.exercises = otis.exercises.map((ex, i) => ({
  ...ex, direction: 'ascending', stepSize: 1, bodyweightPercent: i === 1 ? 75 : 150,
}));

const mile = t(1, 'Run', 'mile');
const vest = 'Wear a 14/20 lb vest or body armor if available.';
const murph = (n: number) => [t(100/n, 'Pull-up'), t(200/n, 'Push-up'), t(300/n, 'Air Squat')];
const plate = t(800, 'Plate Run (25/45 lb)', 'm');
const liam = (n: number) => [t(100/n, 'Toes-to-Bar'), t(50/n, 'Front Squat (105/155 lb)'), t(10/n, 'Rope Climb (15 ft)')];
const spehar = (n: number) => [t(100/n, 'Thruster (95/135 lb)'), t(100/n, 'Chest-to-Bar Pull-up'), t(6/n, 'Run', 'miles')];
const row = (meters: number) => t(meters, 'Row', 'm');
const comas = (name: string) => group(rounds(10, [
  t(13, 'Deadlift (165/225 lb)'), t(13, 'Pull-up'), t(13, 'Row', 'calories'),
  t(13, 'Back Squat (165/225 lb)'), t(13, 'Burpee'),
], { bookend: t(1065, name, name === 'Versa Climb' ? 'ft' : 'm') }), '', [], true);
const one = 'One partner works at a time.';

export const SETUP_CATALOG: CatalogEntry[] = [
  entry('Linda', descending(10, 1, 10, [
    { ...movement('Deadlift'), bodyweightPercent: 150 },
    { ...movement('Bench Press'), bodyweightPercent: 100 },
    { ...movement('Squat Clean'), bodyweightPercent: 75 },
  ])),
  entry('Lyla', descending(10, 1, 10, [
    movement('Muscle-up'), { ...movement('Clean and Jerk'), bodyweightPercent: 100 },
  ])),
  entry('Otis', otis),
  entry('Owen', rounds(5, [{ ...t(24, 'Back Squat'), bodyweightPercent: 100 }, t(800, 'Run', 'm')])),
  entry('Clovis', chipper([t(10, 'Run', 'miles'), t(150, 'Burpee Pull-up')]), 'Straight through', [
    { label: '10 rounds', schedule: rounds(10, [mile, t(15, 'Burpee Pull-up')]) },
  ]),
  entry('Liam', chipper([plate, ...liam(1), plate]), 'Straight through', [
    { label: '10 rounds', schedule: rounds(10, liam(10), { bookend: plate }) },
  ]),
  entry('Murph', { ...rounds(20, murph(20), { bookend: mile }), instructions: vest }, '20 rounds', [
    { label: '10 rounds', schedule: { ...rounds(10, murph(10), { bookend: mile }), instructions: vest } },
    { label: 'Straight through', schedule: { ...chipper([mile, ...murph(1), mile]), instructions: vest } },
  ]),
  entry('Spehar', chipper(spehar(1)), 'Straight through', [
    { label: '2 rounds', schedule: rounds(2, spehar(2)) },
  ]),
  entry('Eva Strong', group(rounds(5, [t(24, 'Double-under'), t(19, 'Toes-to-Bar'),
    t(2, 'Clean and Jerk (135/205 lb)'), t(400, 'Run', 'm')]), 'Run together.',
    ['individual', 'shared', 'shared', 'synchronized'])),
  entry('Horton', group(rounds(9, [t(9, 'Bar Muscle-up'), t(11, 'Clean and Jerk (105/155 lb)'),
    t(50, 'Buddy Carry', 'yd')]), one)),
  entry('Laura', group(amrap(21, [t(30, 'Row', 'calories'), t(20, 'Burpee over Rower'), t(10, 'Power Clean (105/155 lb)')]))),
  entry('Martin', group(chipper([row(2000), { ...t(100, 'Deadlift'), bodyweightPercent: 100 },
    t(50, 'Thruster (65/95 lb)'), row(1000), t(100, 'Hand-release Push-up'), t(50, 'Pull-up'),
    row(500), t(100, 'Sit-up'), t(100, 'Wall Ball (14/20 lb)')]), 'Record one representative deadlift load for the pair.')),
  entry('McCartney', group(chipper([row(2000), t(14, 'DB Thruster (35/50 lb each)'), t(34, 'KB Swing (53/70 lb)'),
    t(484, 'Double-under'), t(108, 'Burpee'), row(2000), t(18, 'Deadlift (155/225 lb)')]), '', [], true)),
  entry('Partner Weston', group(rounds(5, [row(1000), t(200, 'DB Farmer Carry', 'm'),
    t(50, 'Single DB Waiter Walk (right)', 'm'), t(50, 'Single DB Waiter Walk (left)', 'm')]), one + ' Use 35/45 lb dumbbells.')),
  entry('Ryan Comas', comas('Row'), 'Row', ['Ski', 'Versa Climb'].map(label => ({ label, schedule: comas(label) }))),
];
