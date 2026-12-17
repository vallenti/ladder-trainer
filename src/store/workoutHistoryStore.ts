import { validRpe } from '../utils/workoutInsights';
import { create } from 'zustand';
import { Workout, Exercise } from '../types';
import { saveWorkoutHistory, loadWorkoutHistory } from '../utils/storage';

interface WorkoutHistoryStore {
  workoutHistory: Workout[];
  loadHistory: () => Promise<void>;
  addWorkout: (workout: Workout) => Promise<void>;
  deleteWorkoutFromHistory: (workoutId: string) => Promise<void>;
  saveSessionRpe: (workoutId: string, rpe: number | undefined) => Promise<void>;
  savePartialRoundAmounts: (workoutId: string, exercises: Exercise[]) => Promise<void>;
}

export const useWorkoutHistoryStore = create<WorkoutHistoryStore>((set, get) => {
  // History is one JSON array. Read the latest state inside each queued write.
  let pending = Promise.resolve();
  function enqueue(task: () => Promise<void>) {
    const result = pending.then(task);
    pending = result.catch(() => undefined);
    return result;
  }

  function update(transform: (history: Workout[]) => Workout[]) {
    return enqueue(async () => {
      const workoutHistory = transform(get().workoutHistory);
      await saveWorkoutHistory(workoutHistory);
      set({ workoutHistory });
    });
  }

  function edit(id: string, fields: Partial<Workout>) {
    return update(history => {
      if (!history.some(w => w.id === id)) throw new Error('Workout no longer available');
      return history.map(w => w.id === id ? { ...w, ...fields } : w);
    });
  }

  return {
    workoutHistory: [],
    loadHistory: () => enqueue(async () => {
      const history = await loadWorkoutHistory();
      set({ workoutHistory: history.map(w => w.ladderType ? w : {
        ...w, ladderType: 'christmas', maxRounds: w.maxRounds || w.exercises.length,
      }) });
    }),
    addWorkout: workout => update(history => [workout, ...history.filter(w => w.id !== workout.id)]),
    deleteWorkoutFromHistory: id => update(history => history.filter(w => w.id !== id)),
    savePartialRoundAmounts: (id, exercises) => edit(id, { exercises }),
    saveSessionRpe: async (id, sessionRpe) => {
      if (sessionRpe !== undefined && !validRpe(sessionRpe)) throw new Error('Invalid effort rating');
      await edit(id, { sessionRpe });
    },
  };
});
