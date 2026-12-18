export interface ExampleComponentProps {
  title: string;
  onPress: () => void;
}

export interface HomeScreenProps {
  navigation: any; // Replace 'any' with a more specific type if using a navigation library
}

export interface User {
  id: string;
  name: string;
  email: string;
}

export interface ApiResponse<T> {
  data: T;
  message: string;
  success: boolean;
}

export type LadderType = 'christmas' | 'ascending' | 'descending' | 'pyramid' | 'reversepyramid' | 'flexible' | 'chipper' | 'amrap' | 'forreps' | 'emom';
export type WeightUnit = 'kg' | 'lb';
export interface AthleteDetails {
  gender?: 'Male' | 'Female';
  heightCm?: number;
  age?: number;
}
export type DistanceUnit = 'm' | 'km';

export type ExerciseMeasurement =
  | { type: 'reps' }
  | { type: 'distance'; displayUnit: DistanceUnit }
  | { type: 'calories' }
  | { type: 'seconds' }
  | { type: 'custom'; unit: string };

export interface ExerciseLoad {
  precise?: boolean;
  /** Canonical storage value. Keep this in kg to make conversions deterministic. */
  valueKg: number;
  displayUnit: WeightUnit;
}

export type Participation = 'solo' | 'partner' | 'team';
export type WorkRule = 'individual' | 'shared' | 'synchronized' | 'alternating';

export interface Exercise {
  bodyweightPercent?: number;
  workRule?: WorkRule;
  position: number; // One-based within a workout, or zero for buy-in/out.
  name: string; // "Wall Walk", "Row"
  measurement: ExerciseMeasurement;
  load?: ExerciseLoad;
  /** Amounts and increments use whole meters for distance, regardless of display unit. */
  fixedAmount?: number;
  startingAmount?: number;
  amountPerRound?: number;
  partialAmount?: number;
  direction?: 'ascending' | 'descending' | 'constant';
  stepSize?: number;
  /** For ladders with one shared progression. The base is amountPerRound. */
  distanceMode?: 'fixed' | 'ladder';
}

export interface EmomInterval {
  id: string;
  position: number;
  type: 'work' | 'rest';
  /** V1 permits exactly one exercise for work and none for rest. */
  exercises: Exercise[];
}

export type Variant = {
  label: string;
  schedule: Omit<Template, 'variants' | 'variant' | 'name' | 'id' | 'createdAt' | 'source' | 'isBenchmark'>;
};

export interface Template {
  variants?: Variant[];
  variant?: string;
  participation?: Participation;
  instructions?: string;
  id: string;
  name: string;
  exercises: Exercise[];
  restPeriodSeconds: number; // 0 = no rest
  ladderType: LadderType;
  maxRounds: number;
  stepSize?: number; // For ascending/descending ladder: step increment (default 1)
  startingReps?: number; // For ascending/descending ladder: starting reps (default 1)
  timeCap?: number; // For AMRAP: time cap in seconds
  intervalSeconds?: number; // For EMOM: shared interval duration
  emomCycles?: number;
  emomIntervals?: EmomInterval[];
  // Buy In/Out exercise (same exercise before and after workout)
  buyInOutExercise?: Exercise; // Optional buy-in/out exercise
  hasBuyInOut?: boolean; // Whether buy-in/out is enabled
  buyInOutRestSeconds?: number; // Optional rest after buy-in and before buy-out
  /** Whether this workout is shown in the Benchmarks tab. */
  isBenchmark: boolean;
  /** Built-in workouts can be restored; user workouts are never reset by restore. */
  source: 'built-in' | 'user';
  createdAt: Date;
}

export interface Round {
  roundNumber: number;
  startTime: Date;
  endTime?: Date;
  duration: number; // seconds
  kind?: 'main' | 'buy-in' | 'buy-out' | 'partial';
}

export type WorkoutStatus = 'incomplete' | 'completed';

export interface Workout {
  templateId?: string;
  /** Workout clock seconds including rests, excluding pauses. Absent on legacy results. */
  sessionSeconds?: number;
  sessionRpe?: number;
  variant?: string;
  participation?: Participation;
  id: string;
  templateName: string; // snapshot
  exercises: Exercise[]; // snapshot from template
  restPeriodSeconds: number;
  ladderType: LadderType; // snapshot from template
  maxRounds: number; // snapshot from template
  stepSize?: number; // snapshot from template
  startingReps?: number; // snapshot from template
  timeCap?: number; // snapshot from template - for AMRAP
  intervalSeconds?: number; // snapshot from template - for EMOM
  emomCycles?: number;
  emomIntervals?: EmomInterval[];
  // Buy In/Out
  buyInOutExercise?: Exercise; // snapshot from template
  hasBuyInOut?: boolean; // snapshot from template
  buyInOutRestSeconds?: number; // snapshot from template
  buyInCompleted?: boolean; // Track if buy-in is completed
  buyOutCompleted?: boolean; // Track if buy-out is completed
  amrapTimeCapReached?: boolean; // Retains the buy-out phase across pause and restore
  startTime: Date;
  endTime?: Date;
  status: WorkoutStatus;
  totalTime: number; // seconds
  rounds: Round[];
  currentRoundIndex: number; // for resume
}

export interface StravaTokens {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
}
