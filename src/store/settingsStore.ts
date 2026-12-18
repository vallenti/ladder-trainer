import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { AthleteDetails, WeightUnit } from '../types';
import { parseBodyweight, validBodyweightKg } from '../utils/weight';

const WEIGHT_UNIT_KEY = '@preferred_weight_unit';
// Keep the original key so remembered weights survive the profile upgrade.
const PROFILE_KEY = '@workout_bodyweight';

export function validHeight(value: unknown): value is number {
  return typeof value === 'number' && value > 0 && value <= 300 && Number.isInteger(value * 10);
}

export function validAge(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 13 && value <= 120;
}

function readDetails(data: Record<string, unknown>): AthleteDetails {
  const { gender, heightCm, age } = data;
  const normalized = typeof gender === 'string' ? gender.trim().toLowerCase() : undefined;
  return {
    gender: normalized === 'male' ? 'Male' : normalized === 'female' ? 'Female' : undefined,
    heightCm: validHeight(heightCm) ? heightCm : undefined,
    age: validAge(age) ? age : undefined,
  };
}

function readProfile(raw: string | null): { bodyweightKg?: number; details: AthleteDetails } {
  if (!raw) return { details: {} };
  const data: unknown = JSON.parse(raw);
  if (data && typeof data === 'object') {
    if ('version' in data) {
      if (data.version === 1) {
        const details = readDetails(data);
        const bodyweightKg = 'bodyweightKg' in data ? data.bodyweightKg : undefined;
        if (validBodyweightKg(bodyweightKg)) return { bodyweightKg, details };
        if ('gender' in data || details.heightCm || details.age) return { details };
      }
    } else if ('bodyweight' in data && typeof data.bodyweight === 'string'
        && 'unit' in data && (data.unit === 'kg' || data.unit === 'lb')) {
      const kg = parseBodyweight(data.bodyweight, data.unit);
      if (kg !== undefined) return { bodyweightKg: kg, details: {} };
    }
  }
  throw new Error('Invalid saved profile');
}

interface SettingsState {
  bodyweightKg?: number;
  details: AthleteDetails;
  saveProfile: (kg: number | undefined, details: AthleteDetails) => Promise<void>;
  profileStatus: 'loading' | 'ready' | 'error' | 'unavailable';
  loadBodyweight: () => Promise<void>;
  saveBodyweight: (kg: number | undefined) => Promise<void>;
  preferredWeightUnit: WeightUnit;
  loadWeightUnit: () => Promise<void>;
  setPreferredWeightUnit: (unit: WeightUnit) => Promise<void>;
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  details: {},
  profileStatus: 'loading',
  loadBodyweight: async () => {
    set({ profileStatus: 'loading' });
    let raw: string | null;
    try {
      raw = await AsyncStorage.getItem(PROFILE_KEY);
    } catch {
      set({ profileStatus: 'unavailable' });
      return;
    }
    try {
      const { bodyweightKg, details } = readProfile(raw);
      set({ bodyweightKg, details, profileStatus: 'ready' });
    } catch {
      set({ bodyweightKg: undefined, details: {}, profileStatus: 'error' });
    }
  },
  saveBodyweight: bodyweightKg => get().saveProfile(bodyweightKg, get().details),
  saveProfile: async (bodyweightKg, { gender, heightCm, age }) => {
    if (bodyweightKg !== undefined && !validBodyweightKg(bodyweightKg)) throw new Error('Invalid bodyweight');
    if (heightCm !== undefined && !validHeight(heightCm)) throw new Error('Invalid height');
    if (age !== undefined && !validAge(age)) throw new Error('Invalid age');
    if (gender !== undefined && gender !== 'Male' && gender !== 'Female') throw new Error('Invalid gender');
    const details = { gender, heightCm, age };
    if (bodyweightKg === undefined && !details.gender && heightCm === undefined && age === undefined) {
      await AsyncStorage.removeItem(PROFILE_KEY);
    } else {
      await AsyncStorage.setItem(PROFILE_KEY, JSON.stringify({ version: 1, bodyweightKg, ...details }));
    }
    set({ bodyweightKg, details, profileStatus: 'ready' });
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
