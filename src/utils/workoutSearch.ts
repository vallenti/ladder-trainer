import type { Template } from '../types';

export const filterWorkoutsByName = (workouts: Template[], query: string): Template[] => {
  const normalizedQuery = query.trim().toLowerCase();

  if (!normalizedQuery) {
    return workouts;
  }

  return workouts.filter(workout => workout.name.toLowerCase().includes(normalizedQuery));
};
