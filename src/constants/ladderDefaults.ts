import { LadderType } from '../types';

interface LadderDefaults {
  maxRounds: number;
  stepSize: number;
  startingReps: number;
  timeCap?: number; // For AMRAP: time cap in seconds
  intervalSeconds?: number;
  emomCycles?: number;
}

export const LADDER_DEFAULTS: Record<LadderType, LadderDefaults> = {
  christmas: {
    maxRounds: 12,
    stepSize: 1, // Not relevant/used
    startingReps: 1, // Not relevant/used
  },
  ascending: {
    maxRounds: 10,
    stepSize: 1,
    startingReps: 1,
  },
  descending: {
    maxRounds: 10,
    stepSize: 1,
    startingReps: 10,
  },
  pyramid: {
    maxRounds: 5,
    stepSize: 1,
    startingReps: 1,
  },
  reversepyramid: {
    maxRounds: 5,
    stepSize: 1,
    startingReps: 1, // Not relevant/used
  },
  flexible: {
    maxRounds: 5,
    stepSize: 1, // Not relevant/used (per exercise)
    startingReps: 1, // Not relevant/used (per exercise)
  },
  chipper: {
    maxRounds: 5, // Default starting count, will match exercise count
    stepSize: 1, // Not relevant/used
    startingReps: 1, // Not relevant/used (per exercise fixedReps)
  },
  amrap: {
    maxRounds: 999, // Not used - rounds are unlimited until time cap
    stepSize: 1, // Not relevant/used (per exercise)
    startingReps: 1, // Not relevant/used (per exercise)
    timeCap: 600, // Default 10 minutes
  },
  forreps: {
    maxRounds: 5, // Default 5 rounds
    stepSize: 1, // Not relevant/used
    startingReps: 1, // Not relevant/used (per exercise repsPerRound)
  },
  emom: {
    maxRounds: 1,
    stepSize: 1,
    startingReps: 1,
    intervalSeconds: 60,
    emomCycles: 1,
  },
};

export const getLadderDefaults = (ladderType: LadderType): LadderDefaults => {
  return LADDER_DEFAULTS[ladderType];
};

export const DEFAULT_EXERCISE_LIMIT = 12;

export const getExerciseLimit = (ladderType: LadderType): number =>
  ladderType === 'chipper' || ladderType === 'forreps' ? 40 : DEFAULT_EXERCISE_LIMIT;
