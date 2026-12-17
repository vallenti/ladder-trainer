import type { NavigatorScreenParams } from '@react-navigation/native';
import type { StackScreenProps } from '@react-navigation/stack';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';

export type RootStackParamList = {
  HomeTabs: NavigatorScreenParams<HomeTabParamList>;
  Countdown: { workoutId: string; prepared?: Omit<import('./index').Template, 'createdAt'> };
  ActiveWorkout: { workoutId: string };
  Rest: { workoutId: string; restDuration?: number; nextPhase?: 'main' | 'buyout' };
  WorkoutComplete: { workoutId: string; showPartialRoundInput?: boolean };
  Legal: undefined;
};

export type HomeTabParamList = {
  Workouts: undefined;
  Logbook: undefined;
  Settings: undefined;
};

export type WorkoutStackParamList = {
  WorkoutList: undefined;
  CreateEditWorkout: { workoutId?: string; copyId?: string; variant?: string };
  WorkoutDetails: { workoutId: string };
};

export type SettingsStackParamList = {
  SettingsMain: undefined;
  ManageExercises: undefined;
};

export type SettingsNavigation = import('@react-navigation/native').CompositeNavigationProp<
  import('@react-navigation/stack').StackNavigationProp<SettingsStackParamList>,
  import('@react-navigation/stack').StackNavigationProp<RootStackParamList>
>;

// Helper types for screen props
export type HomeTabScreenProps<T extends keyof HomeTabParamList> = BottomTabScreenProps<HomeTabParamList, T>;
export type RootStackScreenProps<T extends keyof RootStackParamList> = StackScreenProps<RootStackParamList, T>;
