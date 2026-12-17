import { type CatalogEntry, chipper, rounds, target } from './prescriptions';

export const TESTS_CATALOG: CatalogEntry[] = [
  {
    key: 'test_sprint_400_m', name: 'Sprint 400 m',
    url: 'https://www.crossfit.com/essentials/crossfit-15-benchmarks',
    schedule: chipper([
      target(400, 'Sprint', 'm'),
    ]),
  },
  {
    key: 'test_run_5k', name: 'Run 5K',
    url: 'https://www.crossfit.com/essentials/crossfit-15-benchmarks',
    schedule: chipper([
      target(5000, 'Run', 'km'),
    ]),
  },
  {
    key: 'test_l1_benchmark', name: 'L1 Benchmark',
    url: 'https://www.crossfit.com/essentials/crossfit-15-benchmarks',
    schedule: rounds(3, [
      target(15, 'Thrusters 65/95 lb'),
      target(12, 'Burpees'),
    ]),
  },
  {
    key: 'test_filthy_fifty', name: 'Filthy Fifty',
    url: 'https://www.crossfit.com/230909',
    schedule: chipper([
      target(50, 'Box jumps 20/24 in'),
      target(50, 'Jumping pull-ups'),
      target(50, 'KB swings (12/16 kg)'),
      target(50, 'Walking lunges'),
      target(50, 'Knees-to-elbows'),
      target(50, 'Push presses 35/45 lb'),
      target(50, 'Hip extensions'),
      target(50, 'Wall balls 14/20 lb'),
      target(50, 'Burpees'),
      target(50, 'Double-unders'),
    ]),
  },
];
