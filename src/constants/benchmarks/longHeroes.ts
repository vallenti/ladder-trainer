import { type CatalogEntry, chipper, rounds, target } from './prescriptions';

type Station = ReturnType<typeof target>;

/** Repeated circuits use independent positions once expanded into a chipper. */
const repeat = (count: number, ...stations: Station[]): Station[] =>
  Array.from({ length: count }, () => stations).flat();

const run = (meters: number) => target(meters, 'Run', 'm');
const row = (meters: number) => target(meters, 'Row', 'm');
const medicineBallRun = (amount: number, unit: 'm' | 'mi') => target(amount, 'Medicine-ball run 14/20 lb', unit);
const sprint = target(50, 'Sprint', 'yd');
const wallBalls = target(10, 'Wall balls 14/20 lb to 9/10 ft');
const ropeClimb = target(1, 'Rope climb');
const burpeesToTarget = target(40, 'Burpees to 6 in target');
const boxStepOvers = target(80, 'Box step-overs 20/24 in');
const handReleasePushUps = target(40, 'Hand-release push-ups');
const strictPullUps = target(20, 'Strict pull-ups');
const partnerRun = target(400, 'Run together (partner workout, split all other work)', 'm');
const weightedRun = target(1600, 'Run in 14/20 lb vest', 'm');
const gobletSquats = target(47, 'KB goblet squats 53/70 lb');

export const LONG_HERO_CATALOG: CatalogEntry[] = [
  {
    key: 'hero_alec', name: 'Alec', url: 'https://www.crossfit.com/benchmark/alec',
    schedule: chipper([
      ...repeat(3, target(8, 'Burpees'), target(28, 'Air squats'), target(9, 'Push-ups')),
      run(1000), target(25, 'Over-the-shoulder sandbag cleans 75/100 lb'), run(1000),
      ...repeat(5, target(10, 'Deadlifts 155/225 lb'), target(14, 'Box jumps 20/24 in'), target(10, 'Burpees')),
    ]),
  },
  {
    key: 'hero_crain', name: 'Crain', url: 'https://www.crossfit.com/benchmark/crain',
    schedule: rounds(2, [
      target(34, 'Push-ups'), sprint,
      target(34, 'Deadlifts 95/135 lb'), sprint,
      target(34, 'Box jumps (24 in)'), sprint,
      target(34, 'Clean & jerks 65/95 lb'), sprint,
      target(34, 'Burpees'), sprint,
      target(34, 'Wall balls 14/20 lb to 9/10 ft'), sprint,
      target(34, 'Pull-ups'), sprint,
    ]),
  },
  {
    key: 'hero_dvb', name: 'DVB', url: 'https://www.crossfit.com/benchmark/dvb',
    schedule: chipper([
      medicineBallRun(1, 'mi'), ...repeat(8, wallBalls, ropeClimb),
      medicineBallRun(800, 'm'), ...repeat(4, wallBalls, ropeClimb),
      medicineBallRun(400, 'm'), ...repeat(2, wallBalls, ropeClimb),
    ]),
  },
  {
    key: 'hero_gage', name: 'Gage', url: 'https://www.crossfit.com/benchmark/gage',
    schedule: chipper([
      row(1996),
      ...repeat(3, target(12, 'Power cleans 105/155 lb'), target(11, 'Back squats 105/155 lb'),
        target(3, 'Rope climbs (15 ft)'), target(27, 'Burpees')),
      row(2024),
    ]),
  },
  {
    key: 'hero_hammy', name: 'Hammy', url: 'https://www.crossfit.com/benchmark/hammy',
    schedule: chipper([
      run(1200), boxStepOvers, handReleasePushUps,
      run(800), burpeesToTarget, strictPullUps,
      run(400), target(20, 'Burpee box jumps 20/24 in'), target(10, 'Ring muscle-ups'),
      run(400), burpeesToTarget, strictPullUps,
      run(800), boxStepOvers, handReleasePushUps, run(1200),
    ]),
  },
  {
    key: 'hero_josh_o', name: 'Josh-O', url: 'https://www.crossfit.com/benchmark/josh-o',
    schedule: chipper([
      partnerRun,
      ...repeat(2, target(44, 'Front squats (two DBs) 35/50 lb'), target(44, 'Floor presses (two DBs) 35/50 lb'),
        target(44, 'Hang clean & jerks (two DBs) 35/50 lb')),
      target(1979, 'Shared row', 'm'),
      ...repeat(2, target(44, 'Deadlifts (two DBs) 35/50 lb'), target(44, 'Bent-over rows (two DBs) 35/50 lb'),
        target(44, 'Lunges (two DBs) 35/50 lb')),
      partnerRun,
    ]),
  },
  {
    key: 'hero_leehan', name: 'Leehan', url: 'https://www.crossfit.com/benchmark/leehan',
    schedule: chipper([
      ...repeat(7, target(6, 'Deadlifts 125/185 lb'), target(6, 'Air squats'), target(6, 'Box jumps 20/24 in')),
      row(1742),
    ]),
  },
  {
    key: 'hero_lumberjack_20', name: 'Lumberjack 20', url: 'https://www.crossfit.com/benchmark/lumberjack-20',
    schedule: chipper([
      target(20, 'Deadlifts 185/275 lb'), run(400),
      target(20, 'KB swings 53/70 lb'), run(400),
      target(20, 'Overhead squats 75/115 lb'), run(400),
      target(20, 'Burpees'), run(400),
      target(20, 'Chest-to-bar pull-ups'), run(400),
      target(20, 'Box jumps 20/24 in'), run(400),
      target(20, 'DB squat cleans 30/45 lb'), run(400),
    ]),
  },
  {
    key: 'hero_operation_red_wings', name: 'Operation Red Wings',
    url: 'https://www.crossfit.com/benchmark/operationredwings',
    schedule: chipper([
      run(1200),
      ...repeat(16, target(8, 'Toes-to-bar'), target(8, 'Burpee box jump-overs 20/24 in')),
      gobletSquats,
    ]),
  },
  {
    key: 'hero_rich', name: 'Rich', url: 'https://www.crossfit.com/benchmark/rich',
    schedule: chipper([
      target(13, 'Squat snatches 105/155 lb'),
      ...repeat(10, target(10, 'Pull-ups'), target(100, 'Sprint', 'm')),
      target(13, 'Squat cleans 105/155 lb'),
    ]),
  },
  {
    key: 'hero_ryan_so', name: 'Ryan SO', url: 'https://www.crossfit.com/benchmark/ryan-so',
    schedule: chipper([
      weightedRun,
      ...repeat(4, target(9, 'Power cleans 95/135 lb'), target(2, 'Strict pull-ups'), target(14, 'Burpees')),
      ...repeat(3, target(13, 'Box jumps 20/24 in'), target(13, 'Push-ups'), target(50, 'Double-unders')),
      weightedRun,
    ]),
  },
  {
    key: 'hero_servais', name: 'Servais', url: 'https://www.crossfit.com/benchmark/servais',
    schedule: chipper([
      target(3, 'Run', '× ½ mi'),
      ...repeat(8, target(19, 'Pull-ups'), target(19, 'Push-ups'), target(19, 'Burpees')),
      target(400, 'Heavy sandbag carry', 'm'),
      target(1, 'DB farmers carry 30/45 lb', 'mi'),
    ]),
  },
  {
    key: 'hero_tommyg3x', name: 'TommyG3x', url: 'https://www.crossfit.com/benchmark/tommyg3x',
    schedule: chipper([
      target(300, 'DB farmers carry 35/50 lb (wear 14/20 lb vest throughout)', 'm'),
      ...repeat(3, target(7, 'Power cleans 95/135 lb'), target(9, 'Push-ups')),
      target(42, 'Burpees'),
      ...repeat(3, target(5, 'Pull-ups'), target(7, 'Deadlifts 155/225 lb')),
      target(200, 'DB farmers carry 35/50 lb', 'm'),
    ]),
  },
  {
    key: 'hero_tpt9000', name: 'TPT9000', url: 'https://www.crossfit.com/benchmark/tpt9000-hero',
    schedule: chipper([
      target(100, 'Run (optional 14/20 lb vest throughout)', 'm'),
      ...repeat(9, target(8, 'Burpees'), target(26, 'KB swings 35/44 lb'),
        target(21, 'Wall balls 14/20 lb to 9/10 ft'), run(100)),
    ]),
  },
];
