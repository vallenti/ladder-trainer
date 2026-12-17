import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { WeightUnit } from '../types';
import { parseBodyweight, validBodyweightKg } from '../utils/weight';

const WEIGHT_UNIT_KEY = '@preferred_weight_unit';
const BODYWEIGHT_KEY = '@workout_bodyweight';

function readBodyweight(raw: string | null) {
  if (!raw) return undefined;
  const data: unknown = JSON.parse(raw);
  if (data && typeof data === 'object') {
    if ('version' in data) {
      if (data.version === 1 && 'bodyweightKg' in data && validBodyweightKg(data.bodyweightKg)) return data.bodyweightKg;
    } else if ('bodyweight' in data && typeof data.bodyweight === 'string'
        && 'unit' in data && (data.unit === 'kg' || data.unit === 'lb')) {
      const kg = parseBodyweight(data.bodyweight, data.unit);
      if (kg !== undefined) return kg;
    }
  }
  throw new Error('Invalid saved bodyweight');
}

interface SettingsState {
  bodyweightKg?: number;
  profileStatus: 'loading' | 'ready' | 'error';
  loadBodyweight: () => Promise<void>;
  saveBodyweight: (kg: number | undefined) => Promise<void>;
  preferredWeightUnit: WeightUnit;
  loadWeightUnit: () => Promise<void>;
  setPreferredWeightUnit: (unit: WeightUnit) => Promise<void>;
}

export const useSettingsStore = create<SettingsState>((set) => ({
  profileStatus: 'loading',
  loadBodyweight: async () => {
    set({ profileStatus: 'loading' });
    try {
      const bodyweightKg = readBodyweight(await AsyncStorage.getItem(BODYWEIGHT_KEY));
      set({ bodyweightKg, profileStatus: 'ready' });
    } catch {
      set({ bodyweightKg: undefined, profileStatus: 'error' });
    }
  },
  saveBodyweight: async bodyweightKg => {
    if (bodyweightKg === undefined) await AsyncStorage.removeItem(BODYWEIGHT_KEY);
    else {
      if (!validBodyweightKg(bodyweightKg)) throw new Error('Invalid bodyweight');
      await AsyncStorage.setItem(BODYWEIGHT_KEY, JSON.stringify({ version: 1, bodyweightKg }));
    }
    set({ bodyweightKg, profileStatus: 'ready' });
  },
  preferredWeightUnit: 'kg',
  loadWeightUnit: async () => {
    const saved = await AsyncStorage.getItem(WEIGHT_UNIT_KEY);
    if (saved === 'kg' || saved === 'lb') set({ preferredWeightUnit: saved });
  },
  setPreferredWeightUnit: async (preferredWeightUnit) => {
    await AsyncStorage.setItem(WEIGHT_UNIT_KEY, preferredWeightUnit);
    set({ preferredWeightUnit });
  },
}));
