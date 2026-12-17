import type { Template } from '../src/types';
import { filterWorkoutsByName } from '../src/utils/workoutSearch';

const makeWorkout = (id: string, name: string): Template => ({
  id,
  name,
  exercises: [{ position: 1, name: 'Burpees', measurement: { type: 'reps' } }],
  restPeriodSeconds: 0,
  ladderType: 'christmas',
  maxRounds: 1,
  isBenchmark: false,
  source: 'user',
  createdAt: new Date('2026-02-07T12:00:00Z'),
});

describe('filterWorkoutsByName', () => {
  const firstMurph = makeWorkout('1', 'Murph');
  const modifiedMurph = makeWorkout('2', 'Modified Murph');
  const secondMurph = makeWorkout('3', 'Murph');
  const numberedWorkout = makeWorkout('4', 'Ladder 20260207');
  const workouts = [firstMurph, numberedWorkout, modifiedMurph, secondMurph];

  it('matches partial names case-insensitively, preserving order and duplicates', () => {
    expect(filterWorkoutsByName(workouts, '  mUR  ')).toEqual([
      firstMurph,
      modifiedMurph,
      secondMurph,
    ]);
  });

  it('uses only the name even for an eight-digit query that looks like a date', () => {
    expect(filterWorkoutsByName(workouts, '20260207')).toEqual([numberedWorkout]);
  });

  it('ignores exercise names', () => {
    expect(filterWorkoutsByName(workouts, 'Burpees')).toEqual([]);
  });

  it.each(['', '   '])('returns the original list for a blank query (%j)', query => {
    expect(filterWorkoutsByName(workouts, query)).toBe(workouts);
  });

  it('handles an empty collection', () => {
    expect(filterWorkoutsByName([], 'Murph')).toEqual([]);
  });
});
