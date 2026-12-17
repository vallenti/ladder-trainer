import { create } from 'zustand';
import { Exercise, Workout, Round, Template } from '../types';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useWorkoutHistoryStore } from './workoutHistoryStore';
import { hydrateExerciseFields } from '../utils/measurementMigration';
import { hydrateInsightFields, sessionDuration } from '../utils/workoutInsights';

const copyExercise = (exercise: Exercise) => ({
  ...exercise,
  measurement: { ...exercise.measurement },
  load: exercise.load && { ...exercise.load },
});

function structuredExerciseSnapshot(template: Template) {
  return {
    exercises: template.exercises.map(copyExercise),
    buyInOutExercise: template.buyInOutExercise && copyExercise(template.buyInOutExercise),
    emomIntervals: template.emomIntervals?.map(interval => ({ ...interval, exercises: interval.exercises.map(copyExercise) })),
  };
}

const PAUSED_WORKOUT_KEY = '@ladder_trainer_paused_workout';

interface PausedWorkoutState {
  activeWorkout: Workout;
  currentRoundStartTime: Date | null;
  elapsedTime: number;
  totalPausedTime: number;
  pauseStartTime: number;
  isTimerFocusMode: boolean;
  isPaused?: boolean;
}

interface ActiveWorkoutStore {
  activeWorkout: Workout | null;
  currentRoundStartTime: Date | null;
  isPaused: boolean;
  elapsedTime: number;
  totalPausedTime: number;
  pauseStartTime: number;
  isMuted: boolean;
  isTimerFocusMode: boolean;
  
  startWorkout: (template: Template) => void;
  toggleMute: () => void;
  setTimerFocusMode: (isTimerFocusMode: boolean) => void;
  completeBuyIn: () => void;
  completeBuyOut: () => void;
  completeRound: (kind?: NonNullable<Round['kind']>) => void;
  startAmrapBuyOut: () => void;
  startCurrentRound: () => void;
  syncEmomProgress: (completedIntervals: number) => void;
  startNextRound: () => void;
  completeWorkout: () => Promise<void>;
  pauseWorkout: (elapsedTime: number, totalPausedTime: number) => Promise<void>;
  checkpointWorkout: (elapsedTime: number, totalPausedTime: number) => Promise<void>;
  resumeWorkout: (continueRest?: boolean) => void;
  discardPausedWorkout: () => Promise<void>;
  loadPausedWorkout: () => Promise<boolean>;
}

export const useActiveWorkoutStore = create<ActiveWorkoutStore>((set, get) => ({
  activeWorkout: null,
  currentRoundStartTime: null,
  isPaused: false,
  elapsedTime: 0,
  totalPausedTime: 0,
  pauseStartTime: 0,
  isMuted: false,
  isTimerFocusMode: false,

  startWorkout: (template: Template) => {
    const workout: Workout = {
      id: Date.now().toString(),
      templateId: template.id,
      templateName: [template.name, template.variant,
        template.participation === 'partner' ? 'Partner score' : template.participation === 'team' ? 'Team score' : undefined,
      ].filter(Boolean).join(' · '),
      participation: template.participation,
      variant: template.variant,
      ...structuredExerciseSnapshot(template),
      restPeriodSeconds: template.restPeriodSeconds,
      ladderType: template.ladderType,
      maxRounds: template.maxRounds,
      stepSize: template.stepSize,
      startingReps: template.startingReps,
      timeCap: template.timeCap,
      intervalSeconds: template.intervalSeconds,
      emomCycles: template.emomCycles,
      // Buy In/Out
      hasBuyInOut: template.hasBuyInOut,
      buyInOutRestSeconds: template.buyInOutRestSeconds,
      buyInCompleted: false,
      buyOutCompleted: false,
      startTime: new Date(),
      endTime: undefined,
      status: 'incomplete',
      totalTime: 0,
      rounds: [],
      currentRoundIndex: 0,
    };
    
    set({ 
      activeWorkout: workout,
      currentRoundStartTime: new Date(),
      isPaused: false,
      elapsedTime: 0,
      totalPausedTime: 0,
      pauseStartTime: 0,
    });
  },

  completeBuyIn: () => {
    if (get().activeWorkout?.buyInCompleted) return;
    get().completeRound('buy-in');
    const { activeWorkout } = get();
    if (!activeWorkout) return;

    set({
      activeWorkout: {
        ...activeWorkout,
        buyInCompleted: true,
      },
    });
  },

  completeBuyOut: () => {
    if (get().activeWorkout?.buyOutCompleted) return;
    get().completeRound('buy-out');
    const { activeWorkout } = get();
    if (!activeWorkout) return;

    set({
      activeWorkout: {
        ...activeWorkout,
        buyOutCompleted: true,
      },
    });
  },

  completeRound: (kind = 'main') => {
    const { activeWorkout, currentRoundStartTime } = get();
    if (!activeWorkout || !currentRoundStartTime) return;

    const endTime = new Date();
    const duration = (endTime.getTime() - currentRoundStartTime.getTime()) / 1000;

    const round: Round = {
      kind,
      roundNumber: activeWorkout.currentRoundIndex + 1,
      startTime: currentRoundStartTime,
      endTime,
      duration,
    };

    set({
      activeWorkout: {
        ...activeWorkout,
        rounds: [...activeWorkout.rounds, round],
      },
      currentRoundStartTime: null,
    });
  },

  syncEmomProgress: (completedIntervals: number) => {
    const { activeWorkout, totalPausedTime } = get();
    if (!activeWorkout || activeWorkout.ladderType !== 'emom' || !activeWorkout.intervalSeconds) return;
    const target = Math.min(Math.max(0, completedIntervals), activeWorkout.maxRounds);
    if (target <= activeWorkout.rounds.length) return;
    const rounds = [...activeWorkout.rounds];
    for (let index = rounds.length; index < target; index += 1) {
      const startTime = new Date(activeWorkout.startTime.getTime() + (totalPausedTime + index * activeWorkout.intervalSeconds) * 1000);
      const endTime = new Date(startTime.getTime() + activeWorkout.intervalSeconds * 1000);
      rounds.push({ roundNumber: index + 1, startTime, endTime, duration: activeWorkout.intervalSeconds });
    }
    set({
      activeWorkout: { ...activeWorkout, rounds, currentRoundIndex: Math.min(target, activeWorkout.maxRounds - 1) },
      currentRoundStartTime: target < activeWorkout.maxRounds
        ? new Date(activeWorkout.startTime.getTime() + (totalPausedTime + target * activeWorkout.intervalSeconds) * 1000)
        : null,
    });
  },

  startCurrentRound: () => set({ currentRoundStartTime: new Date() }),

  startAmrapBuyOut: () => {
    const { activeWorkout } = get();
    if (activeWorkout?.ladderType !== 'amrap' || activeWorkout.amrapTimeCapReached) return;
    get().completeRound('partial');
    set(state => ({
      activeWorkout: state.activeWorkout && { ...state.activeWorkout, amrapTimeCapReached: true },
    }));
  },

  startNextRound: () => {
    const { activeWorkout } = get();
    if (!activeWorkout) return;

    set({
      activeWorkout: {
        ...activeWorkout,
        currentRoundIndex: activeWorkout.currentRoundIndex + 1,
      },
      currentRoundStartTime: new Date(),
    });
  },

  completeWorkout: async () => {
    const { activeWorkout } = get();
    if (!activeWorkout) return;

    const endTime = new Date();
    const totalTime = (endTime.getTime() - activeWorkout.startTime.getTime()) / 1000;

    const completedWorkout: Workout = {
      ...activeWorkout,
      sessionSeconds: sessionDuration(activeWorkout, totalTime - get().totalPausedTime),
      endTime,
      totalTime: activeWorkout.ladderType === 'emom' && activeWorkout.intervalSeconds
        ? activeWorkout.maxRounds * activeWorkout.intervalSeconds
        : totalTime,
      status: 'completed',
    };

    // Add to workout history store
    await useWorkoutHistoryStore.getState().addWorkout(completedWorkout);

    // Clear paused workout from storage
    await AsyncStorage.removeItem(PAUSED_WORKOUT_KEY);

    set({
      activeWorkout: null,
      currentRoundStartTime: null,
      isPaused: false,
      elapsedTime: 0,
      totalPausedTime: 0,
      pauseStartTime: 0,
    });
  },

  pauseWorkout: async (elapsedTime: number, totalPausedTime: number) => {
    const { activeWorkout, currentRoundStartTime, isTimerFocusMode } = get();
    if (!activeWorkout) return;

    if (get().isPaused) return;
    const pauseStartTime = Date.now();
    elapsedTime = (pauseStartTime - activeWorkout.startTime.getTime()) / 1000 - totalPausedTime;
    set({ isPaused: true, elapsedTime, totalPausedTime, pauseStartTime });
    
    const pausedState: PausedWorkoutState = {
      activeWorkout: {
        ...activeWorkout,
        startTime: activeWorkout.startTime,
      },
      currentRoundStartTime,
      elapsedTime,
      totalPausedTime,
      pauseStartTime,
      isTimerFocusMode,
      isPaused: true,
    };

    try {
      await AsyncStorage.setItem(PAUSED_WORKOUT_KEY, JSON.stringify(pausedState));
    } catch (error) {
      console.error('Failed to save paused workout:', error);
    }
  },

  checkpointWorkout: async (elapsedTime: number, totalPausedTime: number) => {
    const { activeWorkout, currentRoundStartTime, isTimerFocusMode } = get();
    if (!activeWorkout) return;
    const state: PausedWorkoutState = {
      activeWorkout,
      currentRoundStartTime,
      elapsedTime,
      totalPausedTime,
      pauseStartTime: 0,
      isTimerFocusMode,
      isPaused: false,
    };
    try {
      await AsyncStorage.setItem(PAUSED_WORKOUT_KEY, JSON.stringify(state));
    } catch (error) {
      console.error('Failed to checkpoint workout:', error);
    }
  },

  resumeWorkout: (continueRest = false) => {
    if (!get().isPaused) return;
    const { activeWorkout, currentRoundStartTime, pauseStartTime, totalPausedTime } = get();
    const pauseDuration = Math.max(0, Date.now() - pauseStartTime) / 1000;

    // A paused rest restores into Active Workout. Resume the next prescription.
    if (activeWorkout && !continueRest && !currentRoundStartTime && activeWorkout.ladderType !== 'emom') {
      const last = activeWorkout.rounds.at(-1);
      if (!activeWorkout.amrapTimeCapReached && last && (last.kind === undefined || last.kind === 'main')
          && last.roundNumber === activeWorkout.currentRoundIndex + 1) {
        get().startNextRound();
      } else {
        get().startCurrentRound();
      }
    }
    
    set({ 
      isPaused: false,
      totalPausedTime: totalPausedTime + pauseDuration,
      ...(currentRoundStartTime && {
        currentRoundStartTime: new Date(currentRoundStartTime.getTime() + pauseDuration * 1000),
      }),
    });
  },

  discardPausedWorkout: async () => {
    try {
      await AsyncStorage.removeItem(PAUSED_WORKOUT_KEY);
      set({
        activeWorkout: null,
        currentRoundStartTime: null,
        isPaused: false,
        elapsedTime: 0,
        totalPausedTime: 0,
        pauseStartTime: 0,
      });
    } catch (error) {
      console.error('Failed to discard paused workout:', error);
    }
  },

  loadPausedWorkout: async () => {
    try {
      const savedState = await AsyncStorage.getItem(PAUSED_WORKOUT_KEY);
      if (!savedState) return false;

      const pausedState: PausedWorkoutState = JSON.parse(savedState);
      
      // Data migration: Add default ladderType and maxRounds if missing
      if (!pausedState.activeWorkout.ladderType) {
        pausedState.activeWorkout.ladderType = 'christmas';
        pausedState.activeWorkout.maxRounds = pausedState.activeWorkout.exercises.length;
      }
      
      Object.assign(pausedState.activeWorkout, hydrateExerciseFields(pausedState.activeWorkout),
        hydrateInsightFields(pausedState.activeWorkout));

      // Convert date strings back to Date objects
      pausedState.activeWorkout.startTime = new Date(pausedState.activeWorkout.startTime);
      if (pausedState.currentRoundStartTime) {
        pausedState.currentRoundStartTime = new Date(pausedState.currentRoundStartTime);
      }
      pausedState.activeWorkout.rounds = pausedState.activeWorkout.rounds.map(round => ({
        ...round,
        startTime: new Date(round.startTime),
        endTime: round.endTime ? new Date(round.endTime) : undefined,
      }));

      set({
        activeWorkout: pausedState.activeWorkout,
        currentRoundStartTime: pausedState.currentRoundStartTime,
        isPaused: pausedState.isPaused ?? true,
        elapsedTime: pausedState.elapsedTime,
        totalPausedTime: pausedState.totalPausedTime,
        pauseStartTime: pausedState.pauseStartTime, // Use the saved pause start time
        isTimerFocusMode: pausedState.isTimerFocusMode || false, // Restore view mode, default to false for old saved states
      });

      return true;
    } catch (error) {
      console.error('Failed to load paused workout:', error);
      return false;
    }
  },

  toggleMute: () => {
    const { isMuted } = get();
    set({ isMuted: !isMuted });
  },

  setTimerFocusMode: (isTimerFocusMode: boolean) => {
    set({ isTimerFocusMode });
  },
}));
