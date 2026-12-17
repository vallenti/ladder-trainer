import AsyncStorage from '@react-native-async-storage/async-storage';
import { Round, Template, Workout } from '../types';
import {
  BENCHMARK_WORKOUTS, generateBenchmarkWorkouts, isBenchmarkWorkout, BENCHMARKS_INITIALIZED_KEY,
  BENCHMARK_REVISION, BENCHMARK_REVISION_KEY,
} from '../constants/benchmarkWorkouts';

import { hydrateExerciseFields, hydrateLegacyAmrapRounds } from './measurementMigration';
import { hydrateInsightFields } from './workoutInsights';

const WORKOUTS_KEY = '@workouts';
const WORKOUT_HISTORY_KEY = '@workout_history';

export const loadWorkouts = async (): Promise<Template[]> => {
  try {
    const data = await AsyncStorage.getItem(WORKOUTS_KEY);
    if (data === null) return [];
    const workouts: unknown = JSON.parse(data);
    if (!Array.isArray(workouts)) throw new Error('Invalid workout library');
    
    return workouts.map(w => {
      if (typeof w?.id !== 'string') throw new Error('Invalid workout ID');
      const fields = hydrateExerciseFields(w);
      // Older Cindy seeds stored fixed AMRAP targets as per-round amounts.
      // Use the saved values (including edits) only when no AMRAP target exists.
      if (w.id === 'benchmark_10' && w.source !== 'user' && w.ladderType === 'amrap') {
        fields.exercises = fields.exercises.map(ex => ex.startingAmount == null && ex.amountPerRound != null
          ? { ...ex, startingAmount: ex.amountPerRound, stepSize: ex.stepSize ?? 0 }
          : ex);
      }
      return { ...w, ...fields, createdAt: new Date(w.createdAt) };
    });
  } catch (error) {
    console.error('Error loading workouts:', error);
    throw error;
  }
};

export const saveWorkouts = async (workouts: Template[]): Promise<void> => {
  try {
    await AsyncStorage.setItem(WORKOUTS_KEY, JSON.stringify(workouts));
  } catch (error) {
    console.error('Error saving workouts:', error);
    throw error;
  }
};

export const loadWorkoutHistory = async (): Promise<Workout[]> => {
  try {
    const data = await AsyncStorage.getItem(WORKOUT_HISTORY_KEY);
    if (!data) return [];
    const history: unknown = JSON.parse(data);
    if (!Array.isArray(history)) return [];
    
    // Filter out any workouts that fail to parse
    const validWorkouts: Workout[] = [];
    
    for (const w of history) {
      try {
        const workout = {
          ...w,
          ...hydrateExerciseFields(w),
          ...hydrateInsightFields(w),
          startTime: new Date(w.startTime),
          endTime: w.endTime ? new Date(w.endTime) : undefined,
          rounds: w.rounds?.map((r: Round) => ({
            ...r,
            startTime: new Date(r.startTime),
            endTime: r.endTime ? new Date(r.endTime) : undefined,
          })) || [],
        };
        hydrateLegacyAmrapRounds(workout);
        validWorkouts.push(workout);
      } catch (itemError) {
        console.warn('Skipping invalid workout entry:', itemError);
        // Continue processing other workouts instead of failing completely
      }
    }
    
    return validWorkouts;
  } catch (error) {
    console.error('Error loading workout history:', error);
    // Don't return empty array - try to recover the raw data
    try {
      const data = await AsyncStorage.getItem(WORKOUT_HISTORY_KEY);
      console.log('Raw workout history data exists, but failed to parse. Data length:', data?.length);
    } catch (e) {
      console.error('Could not even retrieve raw data');
    }
    return [];
  }
};

export const saveWorkoutHistory = async (history: Workout[]): Promise<void> => {
  try {
    await AsyncStorage.setItem(WORKOUT_HISTORY_KEY, JSON.stringify(history));
  } catch (error) {
    console.error('Error saving workout history:', error);
    throw error;
  }
};

// Revision 5 only replaces the old label on an otherwise matching lift.
// A saved actual weight or custom percentage always takes precedence.
const relativeHeroes = new Set(['justin', 'miron', 'ned', 'sham', 'zeus']
  .map(slug => 'benchmark_cf_hero_' + slug));

function upgradeRelativeLifts(id: string, exercises: Template['exercises']): boolean {
  if (!relativeHeroes.has(id)) return false;
  const prescription = BENCHMARK_WORKOUTS.find(t => t.id === id);
  let changed = false;
  for (const ex of exercises) {
    if (ex.load || ex.bodyweightPercent != null || ex.measurement?.type !== 'reps') continue;
    const target = prescription?.exercises.find(e => e.position === ex.position);
    const percent = target?.bodyweightPercent;
    if (!target || !percent) continue;
    const factor = percent === 100 ? '' : percent / 100 + '× ';
    if (ex.name !== target.name + ' (' + factor + 'body weight)') continue;
    ex.name = target.name;
    ex.bodyweightPercent = percent;
    changed = true;
  }
  return changed;
}

// Read the original records for upgrades. A failed read must never become an
// empty library, and serializing hydrated records can discard legacy fields.
async function updateCatalog(restore: boolean): Promise<void> {
  const marker = await AsyncStorage.getItem(BENCHMARK_REVISION_KEY);
  const initialized = await AsyncStorage.getItem(BENCHMARKS_INITIALIZED_KEY);
  const revision = marker === null ? (initialized ? 1 : 0) : Number(marker);
  if (!Number.isSafeInteger(revision) || revision < 0 || marker === '') {
    throw new Error('Invalid benchmark catalog revision');
  }
  if (restore && revision > BENCHMARK_REVISION) throw new Error('A newer catalog is installed');
  if (!restore && revision >= BENCHMARK_REVISION) return;

  const raw = await AsyncStorage.getItem(WORKOUTS_KEY);
  const records: unknown = raw === null ? [] : JSON.parse(raw);
  if (!Array.isArray(records)) throw new Error('Invalid workout library');

  const existing = new Set<string>();
  let upgraded = false;
  const retained = records.filter((item: unknown) => {
    if (!item || typeof item !== 'object' || !('id' in item) || typeof item.id !== 'string'
      || !('exercises' in item) || !Array.isArray(item.exercises)) {
      throw new Error('Invalid stored template');
    }
    const source = 'source' in item ? item.source : undefined;
    if (restore && (source === 'built-in' || (source == null && isBenchmarkWorkout(item.id)))) return false;
    // Validate before writing or marking the update complete. Keep the original
    // serialized fields, including those from previous measurement schemas.
    hydrateExerciseFields({ ...item, exercises: item.exercises });
    if (revision < 5 && source === 'built-in' && upgradeRelativeLifts(item.id, item.exercises)) {
      upgraded = true;
    }
    existing.add(item.id);
    return true;
  });
  const additions = generateBenchmarkWorkouts(restore ? 0 : revision).filter(item => !existing.has(item.id));
  if (upgraded || additions.length || retained.length !== records.length) {
    const next = JSON.stringify([...additions, ...retained]);
    await AsyncStorage.setItem(WORKOUTS_KEY, next);
    if (await AsyncStorage.getItem(WORKOUTS_KEY) !== next) {
      throw new Error('Workout library verification failed');
    }
  }

  // Commit last. An interrupted update can be retried by ID without duplicates.
  if (!initialized) await AsyncStorage.setItem(BENCHMARKS_INITIALIZED_KEY, 'true');
  await AsyncStorage.setItem(BENCHMARK_REVISION_KEY, String(BENCHMARK_REVISION));
}

export const initializeBenchmarkWorkouts = () => updateCatalog(false);
export const restoreBenchmarkWorkouts = () => updateCatalog(true);
