import { type CatalogEntry, amrap, chipper, descending, movement, rounds, target } from './prescriptions';

export const GIRLS_CATALOG: CatalogEntry[] = [
  {
    key: 'girl_amanda', name: 'Amanda',
    url: 'https://www.crossfit.com/faq/wod',
    schedule: descending(9, 2, 3, [
      movement('Muscle-ups'),
      movement('Squat snatches 95/135 lb'),
    ]),
  },
  {
    key: 'girl_andi', name: 'Andi',
    url: 'https://www.crossfit.com/faq/wod',
    schedule: chipper([
      target(100, 'Hang power snatches 45/65 lb'),
      target(100, 'Push presses 45/65 lb'),
      target(100, 'Sumo deadlift high pulls 45/65 lb'),
      target(100, 'Front squats 45/65 lb'),
    ]),
  },
  {
    key: 'girl_angie', name: 'Angie',
    url: 'https://www.crossfit.com/faq/wod',
    schedule: chipper([
      target(100, 'Pull-ups'),
      target(100, 'Push-ups'),
      target(100, 'Sit-ups'),
      target(100, 'Air squats'),
    ]),
  },
  {
    key: 'girl_annie', name: 'Annie',
    url: 'https://www.crossfit.com/faq/wod',
    schedule: descending(50, 10, 5, [
      movement('Double-unders'),
      movement('Sit-ups'),
    ]),
  },
  {
    key: 'girl_barbara', name: 'Barbara',
    url: 'https://www.crossfit.com/faq/wod',
    schedule: rounds(5, [
      target(20, 'Pull-ups'),
      target(30, 'Push-ups'),
      target(40, 'Sit-ups'),
      target(50, 'Air squats'),
    ], { rest: 180 }),
  },
  {
    key: 'girl_barbara_ann', name: 'Barbara Ann',
    url: 'https://www.crossfit.com/faq/wod',
    schedule: rounds(5, [
      target(20, 'Handstand push-ups'),
      target(30, 'Deadlifts 95/135 lb'),
      target(40, 'Sit-ups'),
      target(50, 'Double-unders'),
    ], { rest: 180 }),
  },
  {
    key: 'girl_candy', name: 'Candy',
    url: 'https://www.crossfit.com/faq/wod',
    schedule: rounds(5, [
      target(20, 'Pull-ups'),
      target(40, 'Push-ups'),
      target(60, 'Air squats'),
    ]),
  },
  {
    key: 'girl_diane', name: 'Diane',
    url: 'https://www.crossfit.com/faq/wod',
    schedule: descending(21, 6, 3, [
      movement('Deadlifts 155/225 lb'),
      movement('Handstand push-ups'),
    ]),
  },
  {
    key: 'girl_elizabeth', name: 'Elizabeth',
    url: 'https://www.crossfit.com/faq/wod',
    schedule: descending(21, 6, 3, [
      movement('Cleans 95/135 lb'),
      movement('Ring dips'),
    ]),
  },
  {
    key: 'girl_ellen', name: 'Ellen',
    url: 'https://www.crossfit.com/faq/wod',
    schedule: rounds(3, [
      target(20, 'Burpees'),
      target(21, 'Single DB snatches 35/50 lb'),
      target(12, 'Double DB thrusters 35/50 lb'),
    ]),
  },
  {
    key: 'girl_eva', name: 'Eva',
    url: 'https://www.crossfit.com/faq/wod',
    schedule: rounds(5, [
      target(800, 'Run', 'm'),
      target(30, 'KB swings (1.5/2 pood)'),
      target(30, 'Pull-ups'),
    ]),
  },
  {
    key: 'girl_grace', name: 'Grace',
    url: 'https://www.crossfit.com/faq/wod',
    schedule: chipper([
      target(30, 'Clean & jerks 95/135 lb'),
    ]),
  },
  {
    key: 'girl_grettel', name: 'Grettel',
    url: 'https://www.crossfit.com/faq/wod',
    schedule: rounds(10, [
      target(3, 'Clean & jerks 95/135 lb'),
      target(3, 'Burpees over bar'),
    ]),
  },
  {
    key: 'girl_helen', name: 'Helen',
    url: 'https://www.crossfit.com/faq/wod',
    schedule: rounds(3, [
      target(400, 'Run', 'm'),
      target(21, 'KB swings 35/53 lb'),
      target(12, 'Pull-ups'),
    ]),
  },
  {
    key: 'girl_ingrid', name: 'Ingrid',
    url: 'https://www.crossfit.com/faq/wod',
    schedule: rounds(10, [
      target(3, 'Snatches 95/135 lb'),
      target(3, 'Burpees over bar'),
    ]),
  },
  {
    key: 'girl_isabel', name: 'Isabel',
    url: 'https://www.crossfit.com/faq/wod',
    schedule: chipper([
      target(30, 'Snatches 95/135 lb'),
    ]),
  },
  {
    key: 'girl_jackie', name: 'Jackie',
    url: 'https://www.crossfit.com/faq/wod',
    schedule: chipper([
      target(1000, 'Row', 'm'),
      target(50, 'Thrusters 35/45 lb'),
      target(30, 'Pull-ups'),
    ]),
  },
  {
    key: 'girl_karen', name: 'Karen',
    url: 'https://www.crossfit.com/faq/wod',
    schedule: chipper([
      target(150, 'Wall balls 14/20 lb to 9/10 ft'),
    ]),
  },
  {
    key: 'girl_kelly', name: 'Kelly',
    url: 'https://www.crossfit.com/faq/wod',
    schedule: rounds(5, [
      target(400, 'Run', 'm'),
      target(30, 'Box jumps 20/24 in'),
      target(30, 'Wall balls 14/20 lb'),
    ]),
  },
  {
    key: 'girl_maggie', name: 'Maggie',
    url: 'https://www.crossfit.com/faq/wod',
    schedule: rounds(5, [
      target(20, 'Handstand push-ups'),
      target(40, 'Pull-ups'),
      target(60, 'Alternating single-leg squats'),
    ]),
  },
  {
    key: 'girl_marguerita', name: 'Marguerita',
    url: 'https://www.crossfit.com/faq/wod',
    schedule: chipper([
      target(50, 'Complex (burpee → push-up → jumping jack → sit-up → handstand)'),
    ]),
  },
  {
    key: 'girl_mary', name: 'Mary',
    url: 'https://www.crossfit.com/faq/wod',
    schedule: amrap(20, [
      target(5, 'Handstand push-ups'),
      target(10, 'Alternating single-leg squats'),
      target(15, 'Pull-ups'),
    ]),
  },
  {
    key: 'girl_nancy', name: 'Nancy',
    url: 'https://www.crossfit.com/faq/wod',
    schedule: rounds(5, [
      target(400, 'Run', 'm'),
      target(15, 'Overhead squats 65/95 lb'),
    ]),
  },
  {
    key: 'girl_nasty_girls', name: 'Nasty Girls',
    url: 'https://www.crossfit.com/benchmark/nasty-girls',
    schedule: rounds(3, [
      target(50, 'Air squats'),
      target(7, 'Muscle-ups'),
      target(10, 'Hang power cleans', 'reps', 135),
    ]),
  },
  {
    key: 'girl_nasty_girls_v2', name: 'Nasty Girls V2',
    url: 'https://www.crossfit.com/benchmark/nasty-girls-v2-new',
    schedule: rounds(3, [
      target(50, 'Alternating single-leg squats'),
      target(7, 'Muscle-ups'),
      target(10, 'Hang power cleans 125/175 lb'),
    ]),
  },
  {
    key: 'girl_heavy_grace', name: 'Heavy Grace',
    url: 'https://www.crossfit.com/benchmark/heavy-grace-new',
    schedule: chipper([
      target(30, 'Clean & jerks 155/225 lb'),
    ]),
  },
];
