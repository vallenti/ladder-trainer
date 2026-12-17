import { DistanceUnit, ExerciseMeasurement } from '../types';

export const REP_MEASUREMENT = { type: 'reps' } as const;
export const MAX_REPS = 1000;
/** Bounds arithmetic even when a distance is multiplied by a ladder value and summed. */
export const MAX_DISTANCE_METERS = 1_000_000_000;

const aliases: Record<string, ExerciseMeasurement> = Object.create(null);
for (const [pattern, measurement] of [
  [['rep', 'reps'], REP_MEASUREMENT],
  [['m', 'meter', 'meters', 'metre', 'metres'], { type: 'distance', displayUnit: 'm' }],
  [['km', 'kilometer', 'kilometers', 'kilometre', 'kilometres'], { type: 'distance', displayUnit: 'km' }],
  [['cal', 'cals', 'calorie', 'calories'], { type: 'calories' }],
  [['s', 'sec', 'secs', 'second', 'seconds'], { type: 'seconds' }],
] satisfies [string[], ExerciseMeasurement][]) {
  for (const alias of pattern) aliases[alias] = measurement;
}

export const legacyMeasurement = (unit: unknown): ExerciseMeasurement => {
  const label = typeof unit === 'string' ? unit.trim() : '';
  return label ? aliases[label.toLowerCase()] ?? { type: 'custom', unit: label } : REP_MEASUREMENT;
};

export const isMeasurement = (value: unknown): value is ExerciseMeasurement => {
  if (typeof value !== 'object' || value === null || !('type' in value)) return false;
  switch (value.type) {
    case 'reps':
    case 'calories':
    case 'seconds':
      return true;
    case 'distance':
      return 'displayUnit' in value && (value.displayUnit === 'm' || value.displayUnit === 'km');
    case 'custom':
      return 'unit' in value && typeof value.unit === 'string';
    default:
      return false;
  }
};

export const measurementNames: Record<ExerciseMeasurement['type'], string> = {
  reps: 'Reps',
  distance: 'Distance',
  calories: 'Calories',
  seconds: 'Seconds',
  custom: 'Custom',
};

export const measurementUnit = (measurement: ExerciseMeasurement): string => {
  if (measurement.type === 'distance') return measurement.displayUnit;
  if (measurement.type === 'custom') return measurement.unit.trim();
  return measurement.type;
};

export const formatDistanceNumber = (meters: number, unit: DistanceUnit): string =>
  String(unit === 'km' ? meters / 1000 : meters);

export const formatAmount = (measurement: ExerciseMeasurement, amount: number): string => {
  const value = measurement.type === 'distance' ? formatDistanceNumber(amount, measurement.displayUnit) : String(amount);
  return [value, measurementUnit(measurement)].filter(Boolean).join(' ');
};

export function parseAmount(
  input: string,
  measurement: ExerciseMeasurement,
  { min = 1, max = measurement.type === 'distance' ? MAX_DISTANCE_METERS : Number.MAX_SAFE_INTEGER } = {},
): number | undefined {
  const value = input.trim().replace(',', '.');
  const kilometers = measurement.type === 'distance' && measurement.displayUnit === 'km';
  const pattern = kilometers ? /^(?:\d+(?:\.\d{0,3})?|\.\d{1,3})$/ : /^\d+$/;
  if (!pattern.test(value)) return undefined;
  const amount = kilometers ? Math.round(Number(value) * 1000) : Number(value);
  return Number.isSafeInteger(amount) && amount >= min && amount <= max ? amount : undefined;
}

export const hasMeasurementUnit = (measurement: ExerciseMeasurement): boolean =>
  measurement.type !== 'custom' || Boolean(measurement.unit.trim());
