import { selectVariant } from '../../utils/workoutSetup';
import type { Participation } from '../../types';
import React, { useState, useEffect, useRef } from 'react';
import { type ScrollViewInstance, View, ScrollView, StyleSheet, KeyboardAvoidingView, Platform, TouchableOpacity, Keyboard, Animated, StatusBar } from 'react-native';
import { TextInput, Button, Text, Appbar, Divider, Checkbox, useTheme, Card, Chip, IconButton, Snackbar } from 'react-native-paper';
import { GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { useWorkoutStore } from '../../store/workoutStore';
import { useExerciseStore } from '../../store/exerciseStore';
import ExerciseInput from '../../components/ExerciseInput';
import NumberStepper from '../../components/NumberStepper';
import EmomIntervalInput from '../../components/EmomIntervalInput';
import { moveWorkoutItem, useWorkoutReorder, WorkoutReorderModal, WorkoutReorderRow } from '../../components/WorkoutReorder';
import { EmomInterval, Exercise, LadderType } from '../../types';
import { spacing } from '../../constants/theme';
import { getLadderStrategy, getWorkoutStrategy } from '../../utils/ladderStrategies';
import { formatAmount, hasMeasurementUnit, REP_MEASUREMENT } from '../../utils/measurement';
import { formatExercisePrescription } from '../../utils/workoutAmounts';
import { usesSharedLadder } from '../../utils/measurementMigration';
import { getExerciseLimit, getLadderDefaults } from '../../constants/ladderDefaults';
import { formatDuration, formatEmomLabel, getEmomTotalDuration, getEmomTotalIntervals } from '../../utils/emom';
import { formatLoad } from '../../utils/weight';

type RouteParams = {
  CreateEditWorkout: {
    workoutId?: string; copyId?: string; variant?: string;
  };
};

function blankExercise(position: number, mode: LadderType | 'buy-in-out'): Exercise {
  const exercise: Exercise = { position, measurement: REP_MEASUREMENT, name: '' };
  if (mode === 'flexible') return { ...exercise, direction: 'ascending', startingAmount: 1, stepSize: 1 };
  if (mode === 'amrap') return { ...exercise, direction: 'constant', startingAmount: 1, stepSize: 0 };
  if (mode === 'forreps' || mode === 'emom') return { ...exercise, amountPerRound: 1 };
  return exercise;
}

const positiveAmount = (value: number | undefined): boolean =>
  value !== undefined && Number.isSafeInteger(value) && value > 0;

const EMOM_INTERVAL_LIMIT = 12;

type ExerciseRow = { id: string; exercise: Exercise };
type SequenceChange<T> = (items: T[]) => T[];
type UndoNotice = {
  id: string;
  message: string;
  addedId?: string;
  restoresRemovedItem?: boolean;
  undo?: () => void;
};

function copyExercise(exercise: Exercise): Exercise {
  return { ...exercise, measurement: { ...exercise.measurement }, load: exercise.load && { ...exercise.load } };
}

function insertAt<T>(items: T[], index: number, item: T): T[] {
  return [...items.slice(0, index), item, ...items.slice(index)];
}

function exerciseSummary(exercise: Exercise, type: LadderType): string | undefined {
  const amount = type === 'chipper' ? exercise.fixedAmount
    : type === 'flexible' || type === 'amrap' ? exercise.startingAmount
    : exercise.amountPerRound;
  const amountLabel = amount === undefined ? undefined : formatAmount(exercise.measurement, amount);
  return [amountLabel, formatLoad(exercise.load) ?? (exercise.bodyweightPercent ? `${exercise.bodyweightPercent}% BW` : undefined)]
    .filter(Boolean).join(' · ') || undefined;
}

const CreateEditWorkoutScreen: React.FC = () => {
  const theme = useTheme();
  const navigation = useNavigation();
  const route = useRoute<RouteProp<RouteParams, 'CreateEditWorkout'>>();
  const { addWorkout, updateWorkout, getWorkout } = useWorkoutStore();
  const { addExerciseIfNotExists } = useExerciseStore();
  const scrollViewRef = useRef<ScrollViewInstance>(null);
  
  const workoutId = route.params?.workoutId;
  const isEditing = !!workoutId;
  const copy = route.params?.copyId ? getWorkout(route.params.copyId) : undefined;
  const existingWorkout = copy ? selectVariant(copy, route.params.variant) : isEditing ? getWorkout(workoutId) : undefined;
  const [participation, setParticipation] = useState<Participation>(existingWorkout?.participation ?? 'solo');
  const grouped = participation !== 'solo';
  const withRule = (ex: Exercise): Exercise => ({ ...ex, workRule: grouped ? ex.workRule ?? 'shared' : undefined });

  // Step tracking for creation flow (1 = Select Type, 2 = Configure Details)
  const [currentStep, setCurrentStep] = useState(existingWorkout ? 2 : 1);

  const initialLadderType = existingWorkout?.ladderType || ('' as LadderType);
  const initialDefaults = initialLadderType ? getLadderDefaults(initialLadderType) : getLadderDefaults('christmas');
  
  const [ladderType, setLadderType] = useState<LadderType>(initialLadderType);
  const [maxRounds, setMaxRounds] = useState(existingWorkout?.maxRounds?.toString() || initialDefaults.maxRounds.toString());
  const [stepSize, setStepSize] = useState(existingWorkout?.stepSize?.toString() || initialDefaults.stepSize.toString());
  const [startingReps, setStartingReps] = useState(existingWorkout?.startingReps?.toString() || initialDefaults.startingReps.toString());
  
  // AMRAP time cap - stored as minutes and seconds separately for better UX
  const initialTimeCap = existingWorkout?.timeCap || initialDefaults.timeCap || 600;
  const [timeCapMinutes, setTimeCapMinutes] = useState(Math.floor(initialTimeCap / 60));
  const [timeCapSeconds, setTimeCapSeconds] = useState(initialTimeCap % 60);
  const [intervalSeconds, setIntervalSeconds] = useState(existingWorkout?.intervalSeconds || 60);
  const [emomCycles, setEmomCycles] = useState(existingWorkout?.emomCycles || 1);
  const [emomIntervals, setEmomIntervals] = useState<EmomInterval[]>(existingWorkout?.emomIntervals || [{
    id: `emom-${Date.now()}`,
    position: 1,
    type: 'work',
    exercises: [blankExercise(1, 'emom')],
  }]);
  
  const [name, setName] = useState(copy ? copy.name + ' · ' + route.params.variant : existingWorkout?.name || '');
  const [isBenchmark, setIsBenchmark] = useState(!copy && existingWorkout?.isBenchmark || false);
  const [hasRest, setHasRest] = useState((existingWorkout?.restPeriodSeconds || 0) > 0);
  const [restPeriod, setRestPeriod] = useState(
    existingWorkout?.restPeriodSeconds?.toString() || '60'
  );
  const [exerciseRows, setExerciseRows] = useState<ExerciseRow[]>(() =>
    (existingWorkout?.exercises || [blankExercise(1, ladderType)]).map((exercise, index) => ({ id: `initial-${index}`, exercise }))
  );
  const nextEditorId = useRef(0);
  const newEditorId = () => `editor-${Date.now()}-${++nextEditorId.current}`;
  const isEmom = ladderType === 'emom';
  const exercises = isEmom ? emomIntervals.flatMap(interval => interval.exercises) : exerciseRows.map(row => row.exercise);
  const exerciseLimit = getExerciseLimit(ladderType);
  const exerciseCapacity = ladderType === 'christmas' ? Math.min(exerciseLimit, parseInt(maxRounds, 10) || 10) : exerciseLimit;
  const canAddExercise = exerciseRows.length < exerciseCapacity;
  const canAddInterval = emomIntervals.length < EMOM_INTERVAL_LIMIT;
  const [notice, setNotice] = useState<UndoNotice | null>(null);
  const pendingScrollToCopy = useRef<string | null>(null);
  const sequenceRef = useRef<React.ComponentRef<typeof View>>(null);
  const [reorderStart, setReorderStart] = useState<number | null>(null);
  const [errors, setErrors] = useState<string[]>([]);

  // Buy In/Out state
  const [hasBuyInOut, setHasBuyInOut] = useState(existingWorkout?.hasBuyInOut || false);
  const [buyInOutExercise, setBuyInOutExercise] = useState<Exercise>(
    existingWorkout?.buyInOutExercise || blankExercise(0, 'buy-in-out')
  );
  const canUseBuyInOut = ladderType === 'amrap' || ladderType === 'chipper' || ladderType === 'forreps'
    || (ladderType !== 'emom' && Boolean(existingWorkout?.hasBuyInOut));
  const [hasBuyInOutRest, setHasBuyInOutRest] = useState((existingWorkout?.buyInOutRestSeconds || 0) > 0);
  const [buyInOutRestPeriod, setBuyInOutRestPeriod] = useState(
    existingWorkout?.buyInOutRestSeconds?.toString() || '60'
  );
  const [isNearBottom, setIsNearBottom] = useState(false);
  const [keyboardVisible, setKeyboardVisible] = useState(false);

  // Track previous ladder type to detect changes
  const previousLadderTypeRef = useRef<LadderType | null>(null);
  
  
  // Animation value for step transition
  const slideAnim = useRef(new Animated.Value(0)).current;

  // Update defaults when ladder type changes (only for new workouts)
  useEffect(() => {
    if (!isEditing && ladderType && (!copy || currentStep === 1)) {
      const defaults = getLadderDefaults(ladderType);
      setMaxRounds(defaults.maxRounds.toString());
      setStepSize(defaults.stepSize.toString());
      setStartingReps(defaults.startingReps.toString());
      const defaultTimeCap = defaults.timeCap || 600;
      setTimeCapMinutes(Math.floor(defaultTimeCap / 60));
      setTimeCapSeconds(defaultTimeCap % 60);
      setIntervalSeconds(defaults.intervalSeconds || 60);
      setEmomCycles(defaults.emomCycles || 1);
    }
  }, [ladderType, isEditing]);

  // Reset exercises when ladder type changes on step 1 (when user goes back and changes type)
  useEffect(() => {
    if (!isEditing && ladderType && previousLadderTypeRef.current && previousLadderTypeRef.current !== ladderType && currentStep === 1) {
      // Reset exercises to a fresh single exercise with correct fields for the new ladder type
      setExerciseRows([{ id: newEditorId(), exercise: blankExercise(1, ladderType) }]);
      setNotice(null);
      
      // Reset workout name
      setName('');
      
      // Reset buy in/out as well
      setHasBuyInOut(false);
      setBuyInOutExercise(blankExercise(0, 'buy-in-out'));
      setHasBuyInOutRest(false);
      setBuyInOutRestPeriod('60');
      
      // Reset rest period
      setHasRest(false);
      setRestPeriod('60');
      setEmomIntervals([{ id: `emom-${Date.now()}`, position: 1, type: 'work', exercises: [blankExercise(1, 'emom')] }]);
      setEmomCycles(1);
    }
    previousLadderTypeRef.current = ladderType;
  }, [ladderType, currentStep, isEditing]);

  // Track keyboard visibility
  useEffect(() => {
    const keyboardDidShowListener = Keyboard.addListener(
      'keyboardDidShow',
      () => setKeyboardVisible(true)
    );
    const keyboardDidHideListener = Keyboard.addListener(
      'keyboardDidHide',
      () => setKeyboardVisible(false)
    );

    return () => {
      keyboardDidShowListener.remove();
      keyboardDidHideListener.remove();
    };
  }, []);

  // Animate step transition
  useEffect(() => {
    Animated.timing(slideAnim, {
      toValue: currentStep === 1 ? 0 : 1,
      duration: 300,
      useNativeDriver: true,
    }).start();
  }, [currentStep, slideAnim]);

  // Scroll to top when entering step 2
  useEffect(() => {
    if (currentStep === 2) {
      setTimeout(() => {
        scrollViewRef.current?.scrollTo({ y: 0, animated: false });
      }, 0);
    }
  }, [currentStep]);


  const reindexEmomIntervals = (items: EmomInterval[]): EmomInterval[] => {
    let exercisePosition = 0;
    return items.map((item, index) => ({
      ...item,
      position: index + 1,
      exercises: item.exercises.map(exercise => ({ ...exercise, position: ++exercisePosition })),
    }));
  };

  const addEmomInterval = (type: 'work' | 'rest') => {
    if (!canAddInterval) return;
    const next: EmomInterval = {
      id: newEditorId(),
      position: emomIntervals.length + 1,
      type,
      exercises: type === 'work' ? [blankExercise(1, 'emom')] : [],
    };
    changeIntervals(items => items.length < EMOM_INTERVAL_LIMIT ? [...items, next] : items);
  };

  const changeIntervals = (change: SequenceChange<EmomInterval>) => {
    setEmomIntervals(items => reindexEmomIntervals(change(items)));
  };

  const changeExerciseRows = (change: SequenceChange<ExerciseRow>) => {
    setExerciseRows(items => change(items).map((row, index) => row.exercise.position === index + 1
      ? row : { ...row, exercise: { ...row.exercise, position: index + 1 } }));
  };

  const duplicateRow = <T extends { id: string },>(
    source: T, duplicate: T, apply: (change: SequenceChange<T>) => void, capacity: number, label: string,
  ) => {
    pendingScrollToCopy.current = duplicate.id;
    apply(items => {
      const index = items.findIndex(item => item.id === source.id);
      return index < 0 || items.length >= capacity ? items : insertAt(items, index + 1, duplicate);
    });
    setNotice({
      id: duplicate.id,
      message: `${label} duplicated`,
      addedId: duplicate.id,
      undo: () => apply(items => items.length > 1 ? items.filter(item => item.id !== duplicate.id) : items),
    });
  };

  const removeRow = <T extends { id: string },>(
    items: T[], index: number, apply: (change: SequenceChange<T>) => void, label: string,
  ) => {
    const item = items[index];
    if (!item || items.length < 2) return;
    const next = items[index + 1]?.id;
    const previous = items[index - 1]?.id;
    apply(current => current.length > 1 ? current.filter(row => row.id !== item.id) : current);
    setNotice({
      id: newEditorId(),
      message: `${label} removed`,
      restoresRemovedItem: true,
      undo: () => apply(current => {
        const nextIndex = current.findIndex(row => row.id === next);
        const previousIndex = current.findIndex(row => row.id === previous);
        return insertAt(current, nextIndex >= 0 ? nextIndex : previousIndex >= 0 ? previousIndex + 1 : Math.min(index, current.length), item);
      }),
    });
  };

  const moveRow = (from: number, to: number) => {
    if (isEmom) changeIntervals(items => moveWorkoutItem(items, from, to));
    else changeExerciseRows(items => moveWorkoutItem(items, from, to));
  };
  const sequence = isEmom ? emomIntervals : exerciseRows;
  const reorder = useWorkoutReorder(sequence.map(row => row.id), scrollViewRef, moveRow);
  const openReorder = (index: number) => {
    Keyboard.dismiss();
    setReorderStart(index);
  };

  const applyReorder = (ids: string[]) => {
    const order = <T extends { id: string },>(items: T[]) => {
      const byId = new Map(items.map(item => [item.id, item]));
      return ids.length === items.length && ids.every(id => byId.has(id)) ? ids.map(id => byId.get(id)!) : items;
    };
    if (isEmom) changeIntervals(order);
    else changeExerciseRows(order);
    setReorderStart(null);
  };

  const revealCopy = (id: string, y: number) => {
    if (pendingScrollToCopy.current !== id) return;
    pendingScrollToCopy.current = null;
    const scroll = scrollViewRef.current;
    const content = scroll?.getInnerViewRef();
    if (!scroll || !content) return;
    sequenceRef.current?.measureLayout(
      content,
      (_x, top) => scroll.scrollTo({ y: Math.max(0, top + y - 64), animated: true }),
      () => {},
    );
  };

  const handleScroll = (event: any) => {
    const { layoutMeasurement, contentOffset, contentSize } = event.nativeEvent;
    const paddingToBottom = 50;
    const isBottom = layoutMeasurement.height + contentOffset.y >= contentSize.height - paddingToBottom;
    setIsNearBottom(isBottom);
  };

  const handleAddExercise = () => {
    if (canAddExercise) {
      const id = newEditorId();
      changeExerciseRows(items => items.length < exerciseCapacity
        ? [...items, { id, exercise: blankExercise(items.length + 1, ladderType) }] : items);
      
      // Scroll to bottom to show the new exercise
      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  };


  const validate = (): boolean => {
    const newErrors: string[] = [];

    if (!name.trim()) {
      newErrors.push('Workout name is required');
    }
    if (ladderType !== 'emom' && exercises.length > exerciseLimit) {
      newErrors.push(`This workout type allows up to ${exerciseLimit} exercises`);
    }

    if (exercises.length === 0) {
      newErrors.push('At least one exercise is required');
    }

    exercises.forEach((ex, index) => {
      if (!ex.name.trim()) {
        newErrors.push(`Exercise ${index + 1}: Name is required`);
      }
    });

    if (hasRest && ladderType !== 'emom') {
      const rest = parseInt(restPeriod, 10);
      if (isNaN(rest) || rest <= 0) {
        newErrors.push('Rest period must be a positive number');
      }
    }

    const rounds = Number(maxRounds);
    if (ladderType !== 'amrap' && ladderType !== 'emom' && ladderType !== 'chipper' && !positiveAmount(rounds)) {
      newErrors.push('Max rounds must be a positive number');
    }

    if (ladderType === 'amrap') {
      const totalCap = timeCapMinutes * 60 + timeCapSeconds;
      if (totalCap <= 0) {
        newErrors.push('Time cap must be greater than 0');
      }

    }

    if (ladderType === 'christmas') {
      if (rounds > 12) {
        newErrors.push('Christmas ladder cannot exceed 12 rounds');
      }
      if (rounds > exercises.length) {
        newErrors.push(`Christmas ladder requires at least ${rounds} exercises for ${rounds} rounds`);
      }
    }

    if (ladderType === 'ascending' || ladderType === 'descending' || ladderType === 'pyramid' || ladderType === 'reversepyramid') {
      const step = Number(stepSize);
      if (!positiveAmount(step)) {
        newErrors.push('Step size must be a positive whole number');
      }
      const start = Number(startingReps);
      if ((ladderType === 'ascending' || ladderType === 'descending') && !positiveAmount(start)) {
        newErrors.push('Enter a positive starting ladder count');
      }
      if (ladderType === 'descending' && start - (rounds - 1) * step <= 0
        && exercises.some(exercise => exercise.measurement.type !== 'distance' || exercise.distanceMode === 'ladder')) {
        newErrors.push('The ladder count must stay positive through the last round');
      }
      const peak = ladderType === 'ascending' ? start + (rounds - 1) * step
        : ladderType === 'descending' ? start : Math.ceil(rounds / 2) * step;
      if (exercises.some(exercise => exercise.measurement.type === 'distance' && exercise.distanceMode === 'ladder'
        && !Number.isSafeInteger((exercise.amountPerRound ?? 0) * peak * rounds))) {
        newErrors.push('Reduce the ladder count, distance or number of rounds');
      }
    }

    for (const [index, exercise] of exercises.entries()) {
      if (ladderType === 'emom') break;
      const label = `Exercise ${index + 1}`;
      const distance = exercise.measurement.type === 'distance';
      if (!hasMeasurementUnit(exercise.measurement)) newErrors.push(`${label}: Enter a custom unit`);
      const amount = ladderType === 'chipper' ? exercise.fixedAmount
        : ladderType === 'amrap' || ladderType === 'flexible' ? exercise.startingAmount
        : exercise.amountPerRound;
      if ((!usesSharedLadder(ladderType) || distance) && !positiveAmount(amount)) {
        newErrors.push(`${label}: Enter a valid ${distance ? 'distance' : 'amount'}`);
      }
      const varying = (ladderType === 'amrap' || ladderType === 'flexible')
        && (exercise.direction ?? (ladderType === 'amrap' && !exercise.stepSize ? 'constant' : 'ascending')) !== 'constant';
      if (varying && !positiveAmount(exercise.stepSize)) {
        newErrors.push(`${label}: Enter a positive change per round`);
      }
      if (ladderType === 'flexible' && exercise.direction === 'descending'
        && (exercise.startingAmount ?? 0) - (rounds - 1) * (exercise.stepSize ?? 0) <= 0) {
        newErrors.push(`${label}: The amount must stay positive through the last round`);
      }
    }

    if (ladderType === 'emom') {
      if (intervalSeconds < 15 || intervalSeconds > 900 || intervalSeconds % 15 !== 0) {
        newErrors.push('EMOM interval must be 15 seconds to 15 minutes in 15-second increments');
      }
      if (emomCycles < 1 || emomCycles > 99) newErrors.push('EMOM cycles must be between 1 and 99');
      if (emomIntervals.length < 1 || emomIntervals.length > EMOM_INTERVAL_LIMIT) newErrors.push(`EMOM sequence must contain 1 to ${EMOM_INTERVAL_LIMIT} intervals`);
      if (!emomIntervals.some(interval => interval.type === 'work')) newErrors.push('EMOM sequence must contain at least one work interval');
      emomIntervals.forEach((interval, index) => {
        if (interval.type === 'work') {
          if (interval.exercises.length !== 1) newErrors.push(`Interval ${index + 1}: exactly one exercise is required`);
          const exercise = interval.exercises[0];
          if (exercise && !hasMeasurementUnit(exercise.measurement)) newErrors.push(`Interval ${index + 1}: Enter a custom unit`);
          if (!exercise?.name.trim()) newErrors.push(`Interval ${index + 1}: Exercise name is required`);
          if (!positiveAmount(exercise?.amountPerRound)) newErrors.push(`Interval ${index + 1}: Amount must be positive`);
        } else if (interval.exercises.length !== 0) {
          newErrors.push(`Interval ${index + 1}: Rest cannot contain exercises`);
        }
      });
    }

    // Buy In/Out validation
    if (hasBuyInOut && canUseBuyInOut) {
      if (!buyInOutExercise.name.trim()) {
        newErrors.push('Buy In/Out: Exercise name is required');
      }
      if (!hasMeasurementUnit(buyInOutExercise.measurement) || !positiveAmount(buyInOutExercise.amountPerRound)) {
        newErrors.push('Buy In/Out: Enter a valid amount and unit');
      }
      if (buyInOutExercise.name.length > 100) {
        newErrors.push('Buy In/Out: Exercise name must be 100 characters or less');
      }
      if (hasBuyInOutRest) {
        const rest = parseInt(buyInOutRestPeriod, 10);
        if (isNaN(rest) || rest <= 0) {
          newErrors.push('Buy In/Out: Rest period must be a positive number');
        }
      }
    }

    const all = [...exercises];
    if (canUseBuyInOut && hasBuyInOut) all.push(buyInOutExercise);
    if (all.some(ex => ex.bodyweightPercent !== undefined && (!Number.isSafeInteger(ex.bodyweightPercent) || ex.bodyweightPercent <= 0))) {
      newErrors.push('Bodyweight percentage must be a positive whole number.');
    }
    setErrors(newErrors);
    return newErrors.length === 0;
  };

  const handleSave = async () => {
    if (!validate()) return;

    // Validate workout name length
    if (name.trim().length > 100) {
      setErrors(['Workout name must be 100 characters or less']);
      return;
    }

    // Auto-catalog custom exercises
    for (const exercise of exercises) {
      if (exercise.name.trim()) {
        await addExerciseIfNotExists(exercise.name, exercise.measurement, Boolean(exercise.load || exercise.bodyweightPercent));
      }
    }

    // Auto-catalog buy-in/out exercise if applicable
    if (hasBuyInOut && canUseBuyInOut && buyInOutExercise.name.trim()) {
      await addExerciseIfNotExists(buyInOutExercise.name, buyInOutExercise.measurement, Boolean(buyInOutExercise.load || buyInOutExercise.bodyweightPercent));
    }

    // For chipper, maxRounds equals number of exercises; for AMRAP, set high number
    const finalMaxRounds = ladderType === 'chipper' ? exercises.length : ladderType === 'amrap' ? 999 : ladderType === 'emom' ? getEmomTotalIntervals(emomIntervals, emomCycles) : parseInt(maxRounds, 10);
    
    // Calculate total time cap in seconds from minutes and seconds
    const totalTimeCap = timeCapMinutes * 60 + timeCapSeconds;

    // Determine if buy-in/out should be included (only for amrap, chipper, forreps)
    const shouldIncludeBuyInOut = hasBuyInOut && canUseBuyInOut;

    const workoutData = {
      name: name.trim(),
      participation: grouped ? participation : undefined,
      instructions: existingWorkout?.participation === (grouped ? participation : undefined) ? existingWorkout?.instructions : undefined,
      exercises: exercises.map(withRule),
      restPeriodSeconds: ladderType === 'emom' ? 0 : hasRest ? parseInt(restPeriod, 10) : 0,
      ladderType,
      maxRounds: finalMaxRounds,
      stepSize: (ladderType === 'ascending' || ladderType === 'descending' || ladderType === 'pyramid' || ladderType === 'reversepyramid') ? Number(stepSize) : undefined,
      startingReps: (ladderType === 'ascending' || ladderType === 'descending') ? Number(startingReps) : undefined,
      timeCap: ladderType === 'amrap' ? totalTimeCap : undefined,
      intervalSeconds: ladderType === 'emom' ? intervalSeconds : undefined,
      emomCycles: ladderType === 'emom' ? emomCycles : undefined,
      emomIntervals: ladderType === 'emom' ? reindexEmomIntervals(emomIntervals).map(i => ({ ...i, exercises: i.exercises.map(withRule) })) : undefined,
      // Buy In/Out
      hasBuyInOut: shouldIncludeBuyInOut,
      buyInOutExercise: shouldIncludeBuyInOut ? withRule(buyInOutExercise) : undefined,
      buyInOutRestSeconds: shouldIncludeBuyInOut && hasBuyInOutRest ? parseInt(buyInOutRestPeriod, 10) : undefined,
      isBenchmark,
    };

    if (isEditing && workoutId) {
      await updateWorkout(workoutId, workoutData);
    } else {
      await addWorkout(workoutData);
    }

    navigation.goBack();
  };

  const handleTimeCapPreset = (minutes: number) => {
    setTimeCapMinutes(minutes);
    setTimeCapSeconds(0);
  };

  const generateDefaultWorkoutName = (): string => {
    if (!ladderType) {
      return 'My Workout';
    }
    
    const typeNames = {
      christmas: 'Christmas',
      ascending: 'Ascending',
      descending: 'Descending',
      pyramid: 'Pyramid',
      reversepyramid: 'Reverse Pyramid',
      flexible: 'Flexible',
      chipper: 'Chipper',
      amrap: 'AMRAP',
      forreps: 'For Reps',
      emom: 'EMOM',
    };
    
    return `${typeNames[ladderType]} WOD`;
  };

  const handleNextStep = () => {
    // Validate that a ladder type has been selected
    if (!ladderType) {
      setErrors(['Please select a workout type to continue']);
      return;
    }
    
    setCurrentStep(2);
    setErrors([]); // Clear any errors when moving to next step
    
    // Set default workout name if not already set or still has old default
    if (!name.trim() || name === generateDefaultWorkoutName()) {
      setName(generateDefaultWorkoutName());
    }
  };

  const handleBackStep = () => {
    if (currentStep === 2 && !isEditing) {
      setCurrentStep(1);
      setErrors([]); // Clear any errors when going back
      setNotice(null);
    } else {
      navigation.goBack();
    }
  };

  const getStepTitle = () => {
    if (isEditing) return 'Edit Workout';
    return currentStep === 1 ? 'Select Workout Type' : 'Configure Workout';
  };

  const previewRounds = Number(maxRounds);
  const previewStrategy = ladderType ? getWorkoutStrategy({
    ladderType,
    maxRounds: previewRounds || 1,
    stepSize: Number(stepSize) || 1,
    startingReps: Number(startingReps) || undefined,
    emomIntervals,
  }) : undefined;
  const christmasAmount = (exercise: Exercise, position: number) => {
    const amount = previewStrategy?.getExercisesForRound(position, [{ ...exercise, position }])[0]?.amount;
    return amount === undefined ? undefined : formatAmount(exercise.measurement, amount);
  };

  const generateLadderPreview = (): string | string[] => {
    if (!previewStrategy || !usesSharedLadder(ladderType) || !positiveAmount(previewRounds)) return '';
    const sample = Array.from({ length: ladderType === 'christmas' ? Math.min(previewRounds, 12) : 1 },
      (_, index) => blankExercise(index + 1, ladderType));
    const limit = Math.min(previewRounds, ladderType === 'christmas' ? 4 : 20);
    const lines = Array.from({ length: limit }, (_, index) =>
      previewStrategy.getExercisesForRound(index + 1, sample).map(item => item.amount).join(' - '));
    if (previewRounds > limit) lines.push('...');
    return ladderType === 'christmas' ? lines : lines.join(' - ');
  };

  return (
    <GestureHandlerRootView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <Appbar.Header>
        <Appbar.BackAction onPress={handleBackStep} />
        <Appbar.Content title={getStepTitle()} />
        {currentStep === 2 && <Appbar.Action icon="check" onPress={handleSave} />}
      </Appbar.Header>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
      >
        <GestureDetector gesture={reorder.scrollGesture}>
        <ScrollView
          ref={scrollViewRef}
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContentContainer}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={true}
          onScroll={event => {
            handleScroll(event);
            reorder.onScroll(event);
          }}
          onContentSizeChange={reorder.onContentSizeChange}
          scrollEventThrottle={16}
        >
          <View style={styles.content}>
            {currentStep === 2 && <View style={{ flexDirection: 'row', gap: 6, marginBottom: 12 }}>
              {(['solo', 'partner', 'team'] as const).map(mode =>
                <Chip key={mode} selected={participation === mode} onPress={() => setParticipation(mode)}>
                  {mode[0].toUpperCase() + mode.slice(1)}
                </Chip>)}
            </View>}
            {/* Error Display */}
            {errors.length > 0 && (
              <View style={[styles.errorContainer, { backgroundColor: theme.colors.errorContainer }]}>
                {errors.map((error, index) => (
                  <Text key={index} style={[styles.errorText, { color: theme.colors.error }]}>
                    • {error}
                  </Text>
                ))}
              </View>
            )}

            {/* STEP 1: Ladder Type Selection */}
            {currentStep === 1 && !isEditing && (
              <Animated.View
                style={{
                  opacity: slideAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [1, 0],
                  }),
                  transform: [
                    {
                      translateX: slideAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0, -50],
                      }),
                    },
                  ],
                }}
              >
                <Text variant="titleLarge" style={styles.stepMainTitle}>
                  Choose Your Ladder Type
                </Text>
                <Text variant="bodyMedium" style={[styles.stepDescription, { color: theme.colors.onSurfaceVariant }]}>
                  Select the workout style that best fits your training goals. This cannot be changed later.
                </Text>

                

                {/* Ascending Ladder Card */}
                <Card 
                  style={[
                    styles.ladderTypeCard,
                    { backgroundColor: theme.colors.surface },
                    ladderType === 'ascending' && { 
                      borderColor: theme.colors.primary, 
                      borderWidth: 2, 
                      backgroundColor: theme.dark ? `${theme.colors.primary}25` : theme.colors.primaryContainer 
                    }
                  ]}
                  onPress={() => setLadderType('ascending')}
                >
                  <Card.Content>
                    <View style={styles.ladderTypeHeader}>
                      <MaterialCommunityIcons 
                        name="trending-up" 
                        size={48} 
                        color={ladderType === 'ascending' ? theme.colors.primary : theme.colors.onSurfaceVariant}
                        style={styles.ladderTypeIcon}
                      />
                      <View style={styles.ladderTypeContent}>
                        <Text variant="titleMedium" style={[styles.ladderTypeName, ladderType === 'ascending' && { color: theme.colors.primary }]}>
                          Ascending
                        </Text>
                        {ladderType === 'ascending' && (
                          <Text variant="bodySmall" style={[styles.ladderTypeDescription, { color: theme.colors.onSurface }]}>
                            {getLadderStrategy('ascending', parseInt(stepSize, 10) || 1, parseInt(maxRounds, 10) || 10, parseInt(startingReps, 10) || 1).getDescription()}
                          </Text>
                        )}
                      </View>
                      {ladderType === 'ascending' && (
                        <MaterialCommunityIcons name="check-circle" size={24} color={theme.colors.primary} />
                      )}
                    </View>
                  </Card.Content>
                </Card>

               

                {/* Descending Ladder Card */}
                <Card 
                  style={[
                    styles.ladderTypeCard,
                    { backgroundColor: theme.colors.surface },
                    ladderType === 'descending' && { 
                      borderColor: theme.colors.primary, 
                      borderWidth: 2, 
                      backgroundColor: theme.dark ? `${theme.colors.primary}25` : theme.colors.primaryContainer 
                    }
                  ]}
                  onPress={() => setLadderType('descending')}
                >
                  <Card.Content>
                    <View style={styles.ladderTypeHeader}>
                      <MaterialCommunityIcons 
                        name="trending-down" 
                        size={48} 
                        color={ladderType === 'descending' ? theme.colors.primary : theme.colors.onSurfaceVariant}
                        style={styles.ladderTypeIcon}
                      />
                      <View style={styles.ladderTypeContent}>
                        <Text variant="titleMedium" style={[styles.ladderTypeName, ladderType === 'descending' && { color: theme.colors.primary }]}>
                          Descending
                        </Text>
                        {ladderType === 'descending' && (
                          <Text variant="bodySmall" style={[styles.ladderTypeDescription, { color: theme.colors.onSurface }]}>
                            {getLadderStrategy('descending', parseInt(stepSize, 10) || 1, parseInt(maxRounds, 10) || 10, parseInt(startingReps, 10) || 1).getDescription()}
                          </Text>
                        )}
                      </View>
                      {ladderType === 'descending' && (
                        <MaterialCommunityIcons name="check-circle" size={24} color={theme.colors.primary} />
                      )}
                    </View>
                  </Card.Content>
                </Card>

                {/* Pyramid Ladder Card */}
                <Card 
                  style={[
                    styles.ladderTypeCard,
                    { backgroundColor: theme.colors.surface },
                    ladderType === 'pyramid' && { 
                      borderColor: theme.colors.primary, 
                      borderWidth: 2, 
                      backgroundColor: theme.dark ? `${theme.colors.primary}25` : theme.colors.primaryContainer 
                    }
                  ]}
                  onPress={() => setLadderType('pyramid')}
                >
                  <Card.Content>
                    <View style={styles.ladderTypeHeader}>
                      <MaterialCommunityIcons 
                        name="triangle" 
                        size={48} 
                        color={ladderType === 'pyramid' ? theme.colors.primary : theme.colors.onSurfaceVariant}
                        style={styles.ladderTypeIcon}
                      />
                      <View style={styles.ladderTypeContent}>
                        <Text variant="titleMedium" style={[styles.ladderTypeName, ladderType === 'pyramid' && { color: theme.colors.primary }]}>
                          Pyramid
                        </Text>
                        {ladderType === 'pyramid' && (
                          <Text variant="bodySmall" style={[styles.ladderTypeDescription, { color: theme.colors.onSurface }]}>
                            {getLadderStrategy('pyramid', parseInt(stepSize, 10) || 1, parseInt(maxRounds, 10) || 10).getDescription()}
                          </Text>
                        )}
                      </View>
                      {ladderType === 'pyramid' && (
                        <MaterialCommunityIcons name="check-circle" size={24} color={theme.colors.primary} />
                      )}
                    </View>
                  </Card.Content>
                </Card>

                 {/* Reverse Pyramid Ladder Card */}
                <Card
                  style={[
                    styles.ladderTypeCard,
                    { backgroundColor: theme.colors.surface },
                    ladderType === 'reversepyramid' && {
                      borderColor: theme.colors.primary,
                      borderWidth: 2,
                      backgroundColor: theme.dark ? `${theme.colors.primary}25` : theme.colors.primaryContainer
                    }
                  ]}
                  onPress={() => setLadderType('reversepyramid')}
                >
                  <Card.Content>
                    <View style={styles.ladderTypeHeader}>
                      <MaterialCommunityIcons
                        name="triangle-outline"
                        size={48}
                        color={ladderType === 'reversepyramid' ? theme.colors.primary : theme.colors.onSurfaceVariant}
                        style={styles.ladderTypeIcon}
                      />
                      <View style={styles.ladderTypeContent}>
                        <Text variant="titleMedium" style={[styles.ladderTypeName, ladderType === 'reversepyramid' && { color: theme.colors.primary }]}>
                          Reverse Pyramid
                        </Text>
                        {ladderType === 'reversepyramid' && (
                          <Text variant="bodySmall" style={[styles.ladderTypeDescription, { color: theme.colors.onSurface }]}>
                            {getLadderStrategy('reversepyramid', parseInt(stepSize, 10) || 1, parseInt(maxRounds, 10) || 10).getDescription()}
                          </Text>
                        )}
                      </View>
                      {ladderType === 'reversepyramid' && (
                        <MaterialCommunityIcons name="check-circle" size={24} color={theme.colors.primary} />
                      )}
                    </View>
                  </Card.Content>
                </Card>
                

                {/* Flexible Ladder Card */}
                <Card 
                  style={[
                    styles.ladderTypeCard,
                    { backgroundColor: theme.colors.surface },
                    ladderType === 'flexible' && { 
                      borderColor: theme.colors.primary, 
                      borderWidth: 2, 
                      backgroundColor: theme.dark ? `${theme.colors.primary}25` : theme.colors.primaryContainer 
                    }
                  ]}
                  onPress={() => setLadderType('flexible')}
                >
                  <Card.Content>
                    <View style={styles.ladderTypeHeader}>
                      <MaterialCommunityIcons 
                        name="tune-variant" 
                        size={48} 
                        color={ladderType === 'flexible' ? theme.colors.primary : theme.colors.onSurfaceVariant}
                        style={styles.ladderTypeIcon}
                      />
                      <View style={styles.ladderTypeContent}>
                        <Text variant="titleMedium" style={[styles.ladderTypeName, ladderType === 'flexible' && { color: theme.colors.primary }]}>
                          Flexible
                        </Text>
                        {ladderType === 'flexible' && (
                          <Text variant="bodySmall" style={[styles.ladderTypeDescription, { color: theme.colors.onSurface }]}>
                            {getLadderStrategy('flexible', 1, parseInt(maxRounds, 10) || 10).getDescription()}
                          </Text>
                        )}
                      </View>
                      {ladderType === 'flexible' && (
                        <MaterialCommunityIcons name="check-circle" size={24} color={theme.colors.primary} />
                      )}
                    </View>
                  </Card.Content>
                </Card>

                {/* Chipper Ladder Card */}
                <Card 
                  style={[
                    styles.ladderTypeCard,
                    { backgroundColor: theme.colors.surface },
                    ladderType === 'chipper' && { 
                      borderColor: theme.colors.primary, 
                      borderWidth: 2, 
                      backgroundColor: theme.dark ? `${theme.colors.primary}25` : theme.colors.primaryContainer 
                    }
                  ]}
                  onPress={() => setLadderType('chipper')}
                >
                  <Card.Content>
                    <View style={styles.ladderTypeHeader}>
                      <MaterialCommunityIcons 
                        name="fire" 
                        size={48} 
                        color={ladderType === 'chipper' ? theme.colors.primary : theme.colors.onSurfaceVariant}
                        style={styles.ladderTypeIcon}
                      />
                      <View style={styles.ladderTypeContent}>
                        <Text variant="titleMedium" style={[styles.ladderTypeName, ladderType === 'chipper' && { color: theme.colors.primary }]}>
                          Chipper
                        </Text>
                        {ladderType === 'chipper' && (
                          <Text variant="bodySmall" style={[styles.ladderTypeDescription, { color: theme.colors.onSurface }]}>
                            {getLadderStrategy('chipper', 1, parseInt(maxRounds, 10) || 5).getDescription()}
                          </Text>
                        )}
                      </View>
                      {ladderType === 'chipper' && (
                        <MaterialCommunityIcons name="check-circle" size={24} color={theme.colors.primary} />
                      )}
                    </View>
                  </Card.Content>
                </Card>

                {/* AMRAP Ladder Card */}
                <Card 
                  style={[
                    styles.ladderTypeCard,
                    { backgroundColor: theme.colors.surface },
                    ladderType === 'amrap' && { 
                      borderColor: theme.colors.primary, 
                      borderWidth: 2, 
                      backgroundColor: theme.dark ? `${theme.colors.primary}25` : theme.colors.primaryContainer 
                    }
                  ]}
                  onPress={() => setLadderType('amrap')}
                >
                  <Card.Content>
                    <View style={styles.ladderTypeHeader}>
                      <MaterialCommunityIcons 
                        name="timer" 
                        size={48} 
                        color={ladderType === 'amrap' ? theme.colors.primary : theme.colors.onSurfaceVariant}
                        style={styles.ladderTypeIcon}
                      />
                      <View style={styles.ladderTypeContent}>
                        <Text variant="titleMedium" style={[styles.ladderTypeName, ladderType === 'amrap' && { color: theme.colors.primary }]}>
                          AMRAP
                        </Text>
                        {ladderType === 'amrap' && (
                          <Text variant="bodySmall" style={[styles.ladderTypeDescription, { color: theme.colors.onSurface }]}>
                            {getLadderStrategy('amrap', 1, parseInt(maxRounds, 10) || 999).getDescription()}
                          </Text>
                        )}
                      </View>
                      {ladderType === 'amrap' && (
                        <MaterialCommunityIcons name="check-circle" size={24} color={theme.colors.primary} />
                      )}
                    </View>
                  </Card.Content>
                </Card>

                {/* For Reps Ladder Card */}
                <Card 
                  style={[
                    styles.ladderTypeCard,
                    { backgroundColor: theme.colors.surface },
                    ladderType === 'forreps' && { 
                      borderColor: theme.colors.primary, 
                      borderWidth: 2, 
                      backgroundColor: theme.dark ? `${theme.colors.primary}25` : theme.colors.primaryContainer 
                    }
                  ]}
                  onPress={() => setLadderType('forreps')}
                >
                  <Card.Content>
                    <View style={styles.ladderTypeHeader}>
                      <MaterialCommunityIcons 
                        name="counter" 
                        size={48} 
                        color={ladderType === 'forreps' ? theme.colors.primary : theme.colors.onSurfaceVariant}
                        style={styles.ladderTypeIcon}
                      />
                      <View style={styles.ladderTypeContent}>
                        <Text variant="titleMedium" style={[styles.ladderTypeName, ladderType === 'forreps' && { color: theme.colors.primary }]}>
                          For Reps
                        </Text>
                        {ladderType === 'forreps' && (
                          <Text variant="bodySmall" style={[styles.ladderTypeDescription, { color: theme.colors.onSurface }]}>
                            {getLadderStrategy('forreps', 1, parseInt(maxRounds, 10) || 5).getDescription()}
                          </Text>
                        )}
                      </View>
                      {ladderType === 'forreps' && (
                        <MaterialCommunityIcons name="check-circle" size={24} color={theme.colors.primary} />
                      )}
                    </View>
                  </Card.Content>
                </Card>

                {/* EMOM Card */}
                <Card
                  style={[
                    styles.ladderTypeCard,
                    { backgroundColor: theme.colors.surface },
                    ladderType === 'emom' && { borderColor: theme.colors.primary, borderWidth: 2, backgroundColor: theme.dark ? `${theme.colors.primary}25` : theme.colors.primaryContainer }
                  ]}
                  onPress={() => setLadderType('emom')}
                >
                  <Card.Content>
                    <View style={styles.ladderTypeHeader}>
                      <MaterialCommunityIcons name="timer-sync" size={48} color={ladderType === 'emom' ? theme.colors.primary : theme.colors.onSurfaceVariant} style={styles.ladderTypeIcon} />
                      <View style={styles.ladderTypeContent}>
                        <Text variant="titleMedium" style={[styles.ladderTypeName, ladderType === 'emom' && { color: theme.colors.primary }]}>EMOM</Text>
                        {ladderType === 'emom' && <Text variant="bodySmall" style={[styles.ladderTypeDescription, { color: theme.colors.onSurface }]}>Fixed work on each timed interval. The sequence repeats automatically and can include rest.</Text>}
                      </View>
                      {ladderType === 'emom' && <MaterialCommunityIcons name="check-circle" size={24} color={theme.colors.primary} />}
                    </View>
                  </Card.Content>
                </Card>

                {/* Christmas Ladder Card */}
                <Card 
                  style={[
                    styles.ladderTypeCard,
                    { backgroundColor: theme.colors.surface },
                    ladderType === 'christmas' && { 
                      borderColor: theme.colors.primary, 
                      borderWidth: 2, 
                      backgroundColor: theme.dark ? `${theme.colors.primary}25` : theme.colors.primaryContainer 
                    }
                  ]}
                  onPress={() => setLadderType('christmas')}
                >
                  <Card.Content>
                    <View style={styles.ladderTypeHeader}>
                      <MaterialCommunityIcons 
                        name="pine-tree" 
                        size={48} 
                        color={ladderType === 'christmas' ? theme.colors.primary : theme.colors.onSurfaceVariant}
                        style={styles.ladderTypeIcon}
                      />
                      <View style={styles.ladderTypeContent}>
                        <Text variant="titleMedium" style={[styles.ladderTypeName, ladderType === 'christmas' && { color: theme.colors.primary }]}>
                          Christmas
                        </Text>
                        {ladderType === 'christmas' && (
                          <Text variant="bodySmall" style={[styles.ladderTypeDescription, { color: theme.colors.onSurface }]}>
                            {getLadderStrategy('christmas', 1, parseInt(maxRounds, 10) || 10).getDescription()}
                          </Text>
                        )}
                      </View>
                      {ladderType === 'christmas' && (
                        <MaterialCommunityIcons name="check-circle" size={24} color={theme.colors.primary} />
                      )}
                    </View>
                  </Card.Content>
                </Card>
              </Animated.View>
            )}

            {/* STEP 2: Workout Configuration */}
            {currentStep === 2 && (
              <Animated.View
                style={{
                  opacity: slideAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, 1],
                  }),
                  transform: [
                    {
                      translateX: slideAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [100, 0],
                      }),
                    },
                  ],
                }}
              >
                {/* Show selected ladder type for reference when creating new workout */}
                {!isEditing && (
                  <Card style={[styles.card, { backgroundColor: theme.colors.surfaceVariant }]}>
                    <Card.Content>
                      <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                        SELECTED TYPE
                      </Text>
                      <Text variant="titleMedium" style={{ color: theme.colors.primary, marginTop: 4 }}>
                        {{
                          christmas: 'Christmas Ladder',
                          ascending: 'Ascending Ladder',
                          descending: 'Descending Ladder',
                          pyramid: 'Pyramid Ladder',
                          reversepyramid: 'Reverse Pyramid Ladder',
                          flexible: 'Flexible Ladder',
                          chipper: 'Chipper Ladder',
                          amrap: 'AMRAP',
                          forreps: 'For Reps',
                          emom: 'EMOM',
                        }[ladderType]}
                      </Text>
                    </Card.Content>
                  </Card>
                )}

                {/* Workout Name */}
                <TextInput
                  mode="outlined"
                  label="Workout Name"
                  value={name}
                  onChangeText={setName}
                  style={styles.input}
                  placeholder={generateDefaultWorkoutName()}
                  maxLength={100}
                />

                <View style={styles.checkboxRow}>
                  <Checkbox
                    status={isBenchmark ? 'checked' : 'unchecked'}
                    onPress={() => setIsBenchmark(value => !value)}
                  />
                  <View style={{ flex: 1 }}>
                    <Text variant="bodyLarge" style={styles.checkboxLabel}>Mark as benchmark</Text>
                    <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                      Show this workout in the Benchmarks tab.
                    </Text>
                  </View>
                </View>

            {/* Time Cap - Only for AMRAP */}
            {ladderType === 'amrap' && (
              <View style={styles.timeCapSection}>
                <Text variant="labelLarge" style={[styles.timeCapLabel, { color: theme.colors.onSurface }]}>
                  Time Cap
                </Text>
                
                {/* Quick Preset Chips */}
                <View style={styles.presetChipsContainer}>
                  {[5, 10, 15, 20].map((minutes) => (
                    <Chip
                      key={minutes}
                      selected={timeCapMinutes === minutes && timeCapSeconds === 0}
                      onPress={() => handleTimeCapPreset(minutes)}
                      style={styles.presetChip}
                      textStyle={styles.presetChipText}
                    >
                      {minutes}m
                    </Chip>
                  ))}
                </View>

                {/* Fine-tune with steppers */}
                <View style={styles.timeSteppersContainer}>
                  <View style={styles.timeStepperWrapper}>
                    <NumberStepper
                      label="Minutes"
                      value={timeCapMinutes}
                      onChange={setTimeCapMinutes}
                      min={0}
                      max={60}
                      step={1}
                    />
                  </View>
                  <View style={styles.timeStepperWrapper}>
                    <NumberStepper
                      label="Seconds"
                      value={timeCapSeconds}
                      onChange={setTimeCapSeconds}
                      min={0}
                      max={59}
                      step={15}
                    />
                  </View>
                </View>

                {/* Display total time */}
                <Text variant="bodySmall" style={[styles.totalTimeDisplay, { color: theme.colors.primary }]}>
                  Total: {timeCapMinutes}:{timeCapSeconds.toString().padStart(2, '0')} 
                </Text>
              </View>
            )}

            {ladderType === 'emom' && (
              <View style={styles.timeCapSection}>
                <Text variant="labelLarge" style={[styles.timeCapLabel, { color: theme.colors.onSurface }]}>Shared interval duration</Text>
                <View style={styles.presetChipsContainer}>
                  {[60, 120, 180].map(seconds => (
                    <Chip key={seconds} selected={intervalSeconds === seconds} onPress={() => setIntervalSeconds(seconds)} style={styles.presetChip}>
                      {formatEmomLabel(seconds)}
                    </Chip>
                  ))}
                </View>
                <NumberStepper label="Seconds" value={intervalSeconds} onChange={setIntervalSeconds} min={15} max={900} step={15} />
                <NumberStepper label="Cycles" value={emomCycles} onChange={setEmomCycles} min={1} max={99} step={1} />
                <Text variant="bodyMedium" style={[styles.totalTimeDisplay, { color: theme.colors.primary }]}>
                  {emomIntervals.length} intervals × {emomCycles} cycles = {getEmomTotalIntervals(emomIntervals, emomCycles)} intervals · {formatDuration(getEmomTotalDuration(intervalSeconds, emomIntervals, emomCycles))}
                </Text>
              </View>
            )}

            {/* Max Rounds - Not shown for chipper (auto-calculated from exercise count) or AMRAP (unlimited) */}
            {ladderType !== 'chipper' && ladderType !== 'amrap' && ladderType !== 'emom' && (
              <TextInput
                mode="outlined"
                label="Maximum Rounds"
                value={maxRounds}
                onChangeText={setMaxRounds}
                keyboardType="numeric"
                style={styles.input}
              />
            )}

            {/* Starting Reps - Only for ascending and descending ladder */}
            {(ladderType === 'ascending' || ladderType === 'descending') && (
              <TextInput
                mode="outlined"
                label="Starting ladder count"
                value={startingReps}
                onChangeText={setStartingReps}
                keyboardType="numeric"
                style={styles.input}
              />
            )}

            {/* Step Size - Only for ascending, descending, and pyramid ladders */}
            {(ladderType === 'ascending' || ladderType === 'descending' || ladderType === 'pyramid' || ladderType === 'reversepyramid') && (
              <TextInput
                mode="outlined"
                label="Step Size"
                value={stepSize}
                onChangeText={setStepSize}
                keyboardType="numeric"
                style={styles.input}
              />
            )}

            {/* Ladder preview */}
            {(() => {
              const preview = generateLadderPreview();
              return preview && (Array.isArray(preview) ? preview.length > 0 : preview) && (
                <Card style={[styles.previewCard, { 
                  backgroundColor: theme.dark ? `${theme.colors.primary}25` : theme.colors.primaryContainer,
                  borderColor: theme.colors.primary,
                  borderWidth: 1,
                }]}>
                  <Card.Content>
                    <Text variant="labelSmall" style={{ 
                      color: theme.colors.primary, 
                      marginBottom: 4, 
                      fontWeight: 'bold' 
                    }}>
                      REPS PREVIEW
                    </Text>
                    {Array.isArray(preview) ? (
                      <View style={styles.christmasPreview}>
                        {preview.map((line, index) => (
                          <Text 
                            key={index} 
                            variant="bodyLarge" 
                            style={{ 
                              color: theme.colors.onSurface, 
                              fontWeight: line === '...' ? 'normal' : '600',
                              textAlign: 'center',
                              opacity: line === '...' ? 0.6 : 1,
                            }}
                          >
                            {line}
                          </Text>
                        ))}
                      </View>
                    ) : (
                      <Text variant="titleMedium" style={{ color: theme.colors.onSurface, fontWeight: 'bold' }}>
                        {preview}
                      </Text>
                    )}
                  </Card.Content>
                </Card>
              );
            })()}

            {/* Rest Period */}
            {ladderType !== 'emom' && <View style={styles.restSection}>
              <View style={styles.checkboxRow}>
                <Checkbox.Android
                  status={hasRest ? 'checked' : 'unchecked'}
                  onPress={() => setHasRest(!hasRest)}
                />
                <Text variant="bodyLarge" style={styles.checkboxLabel}>
                  Include rest period between rounds
                </Text>
              </View>

              {hasRest && (
                <TextInput
                  mode="outlined"
                  label="Rest Period (seconds)"
                  value={restPeriod}
                  onChangeText={setRestPeriod}
                  keyboardType="numeric"
                  placeholder="60"
                  style={styles.restInput}
                />
              )}
            </View>}

            <Divider style={styles.divider} />

            {/* Exercises Section */}
            <View style={styles.exercisesHeader}>
              <Text variant="titleLarge">{isEmom ? 'Interval sequence' : 'Exercises'} ({sequence.length})</Text>
              {sequence.length > 1 && <Button compact onPress={() => openReorder(0)}>Reorder</Button>}
            </View>
            {ladderType === 'christmas' && sequence.length > 1 && (
              <Text variant="bodySmall" style={styles.sequenceNote}>Exercise order determines when each exercise starts and its ladder count.</Text>
            )}
            {(isEmom ? !canAddInterval : !canAddExercise) && (
              <Text variant="bodySmall" style={styles.sequenceNote}>
                {isEmom ? `Interval limit reached (${EMOM_INTERVAL_LIMIT})`
                  : ladderType === 'christmas' && exerciseCapacity < exerciseLimit
                    ? 'Exercise limit reached. Increase the number of rounds to add more.'
                    : `Exercise limit reached (${exerciseLimit})`}
              </Text>
            )}
            <View ref={sequenceRef} collapsable={false}>
              {sequence.map((row, index) => {
                const up = index > 0 ? () => moveRow(index, index - 1) : undefined;
                const down = index < sequence.length - 1 ? () => moveRow(index, index + 1) : undefined;
                const label = 'exercise' in row
                  ? `${row.exercise.name.trim() || 'exercise'}, position ${index + 1}`
                  : `interval ${index + 1}`;
                return (
                  <WorkoutReorderRow key={row.id} id={row.id} index={index} label={label} reorder={reorder}
                    onMoveUp={up} onMoveDown={down} onPress={() => openReorder(index)}
                    onLayout={event => revealCopy(row.id, event.nativeEvent.layout.y)}
                    highlighted={notice?.addedId === row.id}
                  >
                    {handle => 'exercise' in row ? (
                      <ExerciseInput grouped={grouped} exercise={row.exercise} mode={ladderType}
                        dragHandle={handle} onMoveUp={up} onMoveDown={down}
                        positionSummary={ladderType === 'christmas' ? christmasAmount(row.exercise, row.exercise.position) : undefined}
                        onChange={exercise => changeExerciseRows(items =>
                          items.map(item => item.id === row.id ? { ...item, exercise } : item))}
                        onDelete={sequence.length > 1 ? () => removeRow(exerciseRows, index, changeExerciseRows, 'Exercise') : undefined}
                        onDuplicate={() => {
                          if (canAddExercise) duplicateRow(row, { id: newEditorId(), exercise: copyExercise(row.exercise) }, changeExerciseRows, exerciseCapacity, 'Exercise');
                        }}
                        duplicateDisabled={!canAddExercise} scrollViewRef={scrollViewRef}
                      />
                    ) : (
                      <EmomIntervalInput grouped={grouped} interval={row} dragHandle={handle}
                        canDelete={sequence.length > 1}
                        onChangeExercise={exercise => changeIntervals(items =>
                          items.map(item => item.id === row.id ? { ...item, exercises: [exercise] } : item))}
                        onDelete={() => removeRow(emomIntervals, index, changeIntervals, 'Interval')}
                        onDuplicate={() => {
                          if (canAddInterval) duplicateRow(row, { ...row, id: newEditorId(), exercises: row.exercises.map(copyExercise) }, changeIntervals, EMOM_INTERVAL_LIMIT, 'Interval');
                        }}
                        duplicateDisabled={!canAddInterval} scrollViewRef={scrollViewRef}
                      />
                    )}
                  </WorkoutReorderRow>
                );
              })}
            </View>

            {previewStrategy && (usesSharedLadder(ladderType) || ladderType === 'flexible' || ladderType === 'amrap')
              && exercises.some(exercise => exercise.measurement.type === 'distance' && exercise.name.trim()) && (
              <View style={{ gap: spacing.sm, marginBottom: spacing.md }}>
                <Text variant="titleSmall">Distance preview</Text>
                {Array.from({ length: Math.min(3, Math.max(0, Math.floor(previewRounds || 0))) }, (_, index) => {
                  const entries = previewStrategy.getExercisesForRound(index + 1, exercises)
                    .filter(({ exercise }) => exercise.name.trim() && exercise.measurement.type === 'distance');
                  return entries.length > 0 && (
                    <Text key={index} variant="bodyMedium">
                      Round {index + 1} · {entries.map(({ exercise, amount }) => formatExercisePrescription(exercise, amount)).join(' / ')}
                    </Text>
                  );
                })}
              </View>
            )}

            {(() => {
              if (ladderType === 'emom') {
                return canAddInterval && (
                  <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                    <Button mode="outlined" onPress={() => addEmomInterval('work')} icon="plus" style={[styles.addButton, { flex: 1 }]}>Work</Button>
                    <Button mode="outlined" onPress={() => addEmomInterval('rest')} icon="bed" style={[styles.addButton, { flex: 1 }]}>Rest</Button>
                  </View>
                );
              }
              return canAddExercise && (
                <Button
                  mode="outlined"
                  onPress={handleAddExercise}
                  icon="plus"
                  style={styles.addButton}
                >
                  Add Exercise
                </Button>
              );
            })()}

            {/* Buy In/Out Section - Only for AMRAP, Chipper, ForReps */}
            {canUseBuyInOut && (
              <>
                <Divider style={styles.divider} />
                
                <View style={styles.buyInOutSection}>
                  <View style={styles.checkboxRow}>
                    <Checkbox.Android
                      status={hasBuyInOut ? 'checked' : 'unchecked'}
                      onPress={() => setHasBuyInOut(!hasBuyInOut)}
                    />
                    <View>
                      <Text variant="bodyLarge" style={styles.checkboxLabel}>
                        Add Buy In/Out exercise
                      </Text>
                      <Text variant="bodySmall" style={[{ color: theme.colors.onSurfaceVariant }, styles.buyInOutDescription]}>
                        Same exercise performed before and after the main workout
                      </Text>
                    </View>
                  </View>

                  {hasBuyInOut && (
                    <View>
                      <Card style={[styles.buyInOutCard, { backgroundColor: theme.colors.surface, shadowColor: theme.colors.shadow }]}>
                        <Card.Content>
                          <ExerciseInput grouped={grouped}
                            exercise={buyInOutExercise}
                            mode="buy-in-out"
                            onChange={setBuyInOutExercise}
                            scrollViewRef={scrollViewRef}
                          />

                        {/* Buy In/Out Rest Period */}
                        <View style={styles.buyInOutRestSection}>
                          <View style={styles.checkboxRow}>
                            <Checkbox.Android
                              status={hasBuyInOutRest ? 'checked' : 'unchecked'}
                              onPress={() => setHasBuyInOutRest(!hasBuyInOutRest)}
                            />
                            <Text variant="bodyMedium" style={styles.checkboxLabel}>
                              Rest after Buy In / before Buy Out
                            </Text>
                          </View>

                          {hasBuyInOutRest && (
                            <TextInput
                              mode="outlined"
                              label="Rest Period (seconds)"
                              value={buyInOutRestPeriod}
                              onChangeText={setBuyInOutRestPeriod}
                              keyboardType="numeric"
                              placeholder="60"
                              style={styles.restInput}
                            />
                          )}
                        </View>

                        {/* Improved Example Flow */}
                        <View style={[styles.buyInOutExample, { backgroundColor: theme.colors.surfaceVariant, borderColor: theme.colors.outline }]}>
                          <Text variant="labelSmall" style={[{ color: theme.colors.primary }, styles.exampleLabel]}>
                            WORKOUT FLOW
                          </Text>
                          <View style={styles.flowStep}>
                            <View style={[styles.flowNumber, { backgroundColor: theme.colors.primary }]}>
                              <Text style={[styles.flowNumberText, { color: '#FFFFFF' }]}>1</Text>
                            </View>
                            <Text variant="bodyMedium" style={[styles.flowText, { color: theme.colors.onSurface }]}>
                              {buyInOutExercise.amountPerRound ? formatAmount(buyInOutExercise.measurement, buyInOutExercise.amountPerRound) : ''} {buyInOutExercise.name || 'Buy In Exercise'}
                            </Text>
                          </View>
                          {hasBuyInOutRest && (
                            <View style={styles.flowStep}>
                              <View style={[styles.flowNumber, { backgroundColor: theme.colors.surfaceVariant, borderWidth: 1, borderColor: theme.colors.outline }]}>
                                <Text style={[styles.flowNumberText, { color: theme.colors.onSurfaceVariant }]}>⏱</Text>
                              </View>
                              <Text variant="bodyMedium" style={[styles.flowText, { color: theme.colors.onSurfaceVariant }]}>
                                Rest {buyInOutRestPeriod}s
                              </Text>
                            </View>
                          )}
                          <View style={styles.flowStep}>
                            <View style={[styles.flowNumber, { backgroundColor: theme.colors.primary }]}>
                              <Text style={[styles.flowNumberText, { color: '#FFFFFF' }]}>2</Text>
                            </View>
                            <Text variant="bodyMedium" style={[styles.flowText, { color: theme.colors.onSurface, fontWeight: 'bold' }]}>
                              Main Workout ({ladderType === 'amrap' ? 'AMRAP' : ladderType === 'chipper' ? 'Chipper' : 'For Reps'})
                            </Text>
                          </View>
                          {hasBuyInOutRest && (
                            <View style={styles.flowStep}>
                              <View style={[styles.flowNumber, { backgroundColor: theme.colors.surfaceVariant, borderWidth: 1, borderColor: theme.colors.outline }]}>
                                <Text style={[styles.flowNumberText, { color: theme.colors.onSurfaceVariant }]}>⏱</Text>
                              </View>
                              <Text variant="bodyMedium" style={[styles.flowText, { color: theme.colors.onSurfaceVariant }]}>
                                Rest {buyInOutRestPeriod}s
                              </Text>
                            </View>
                          )}
                          <View style={styles.flowStep}>
                            <View style={[styles.flowNumber, { backgroundColor: theme.colors.primary }]}>
                              <Text style={[styles.flowNumberText, { color: '#FFFFFF' }]}>3</Text>
                            </View>
                            <Text variant="bodyMedium" style={[styles.flowText, { color: theme.colors.onSurface }]}>
                              {buyInOutExercise.amountPerRound ? formatAmount(buyInOutExercise.measurement, buyInOutExercise.amountPerRound) : ''} {buyInOutExercise.name || 'Buy Out Exercise'}
                            </Text>
                          </View>
                        </View>
                      </Card.Content>
                    </Card>
                    </View>
                  )}
                </View>
              </>
            )}
              </Animated.View>
            )}
          </View>
        </ScrollView>
        </GestureDetector>

        {/* Fixed Next Button for Step 1 */}
        {currentStep === 1 && !isEditing && ladderType && (
          <View style={[styles.buttonContainer, { backgroundColor: theme.colors.surface, borderTopColor: theme.colors.outline }]}>
            <Button
              mode="contained"
              onPress={handleNextStep}
              icon="arrow-right"
              contentStyle={styles.nextButtonContent}
              style={styles.fixedNextButton}
              textColor='#fff'
            >
              Next: Configure Workout
            </Button>
          </View>
        )}

        {/* Fixed Save Button for Step 2 */}
        {currentStep === 2 && !keyboardVisible && (
          <View style={[styles.buttonContainer, { backgroundColor: theme.colors.surface, borderTopColor: theme.colors.outline }]}>
            <Button
              mode="contained"
              onPress={handleSave}
              
              contentStyle={isNearBottom ? styles.nextButtonContent : styles.nextButtonContentSmall}
              style={styles.fixedNextButton}
              textColor='#fff'
            >
              {isEditing ? 'Update Workout' : 'Save Workout'}
            </Button>
          </View>
        )}
      </KeyboardAvoidingView>
      {notice && <Snackbar
        key={notice.id}
        visible={reorderStart === null}
        onDismiss={() => setNotice(null)}
        wrapperStyle={{ bottom: keyboardVisible ? 0 : 76 }}
        duration={5000}
        action={notice.undo ? {
          label: 'Undo',
          onPress: () => {
            if (notice.restoresRemovedItem && !(isEmom ? canAddInterval : canAddExercise)) {
              setNotice({ id: newEditorId(), message: isEmom ? 'Interval limit reached' : 'Exercise limit reached' });
              return;
            }
            notice.undo?.();
            setNotice(null);
          },
        } : undefined}
      >
        {notice.message}
      </Snackbar>}
      {reorderStart !== null && <WorkoutReorderModal
        intervals={isEmom}
        christmas={ladderType === 'christmas'}
        initialIndex={reorderStart}
        items={sequence.map((row, index) => {
          const exercise = 'exercise' in row ? row.exercise : row.exercises[0];
          return {
            id: row.id,
            name: exercise?.name.trim() || (exercise ? `Exercise ${index + 1}` : 'Rest'),
            summary: exercise && exerciseSummary(exercise, ladderType),
            summaryAtPosition: exercise && ladderType === 'christmas' ? position => christmasAmount(exercise, position) : undefined,
          };
        })}
        onCancel={() => setReorderStart(null)}
        onDone={applyReorder}
      />}
    </GestureHandlerRootView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  keyboardView: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContentContainer: {
    flexGrow: 1,
    paddingBottom: spacing.xl,
  },
  content: {
    padding: spacing.md,
  },
  // Step 1 Styles
  stepMainTitle: {
    marginBottom: spacing.sm,
    fontWeight: 'bold',
  },
  stepDescription: {
    marginBottom: spacing.lg,
  },
  ladderTypeCard: {
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  ladderTypeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  ladderTypeIcon: {
    marginRight: spacing.xs,
  },
  ladderTypeContent: {
    flex: 1,
  },
  ladderTypeName: {
    fontWeight: '700',
    fontSize: 18,
  },
  ladderTypeDescription: {
    marginTop: spacing.xs,
    lineHeight: 18,
  },
  buttonContainer: {
    padding: spacing.md,
    borderTopWidth: 1,
  },
  fixedNextButton: {
    marginTop: 0,
  },
  nextButton: {
    marginTop: spacing.lg,
  },
  nextButtonContent: {
    flexDirection: 'row-reverse',
    paddingVertical: spacing.sm,
    color: '#FFFFFF',
  },
  nextButtonContentSmall: {
    flexDirection: 'row-reverse',
    paddingVertical: spacing.xs,
    color: '#FFFFFF',
  },
  previewCard: {
    marginBottom: spacing.md,
  },
  christmasPreview: {
    alignItems: 'center',
    gap: 4,
  },
  card: {
    marginBottom: spacing.md,
  },
  sectionTitle: {
    marginBottom: spacing.xs,
    fontWeight: 'bold',
  },
  sectionDescription: {
    marginBottom: spacing.md,
  },
  input: {
    marginBottom: spacing.md,
  },
  restSection: {
    marginBottom: spacing.md,
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  checkboxLabel: {
    marginLeft: spacing.sm,
    flex: 1,
  },
  restInput: {
    marginTop: spacing.sm,
  },
  divider: {
    marginVertical: spacing.lg,
  },
  exercisesHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  sequenceNote: { marginBottom: spacing.sm },
  addButton: {
    marginTop: spacing.md,
  },
  errorContainer: {
    padding: spacing.md,
    borderRadius: 8,
    marginBottom: spacing.md,
  },
  errorText: {
    marginVertical: 2,
  },
  timeCapSection: {
    marginBottom: spacing.md,
  },
  timeCapLabel: {
    marginBottom: spacing.sm,
    fontWeight: '600',
  },
  presetChipsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  presetChip: {
    marginRight: 0,
  },
  presetChipText: {
    fontSize: 14,
  },
  timeSteppersContainer: {
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.sm,
  },
  timeStepperWrapper: {
    flex: 1,
  },
  totalTimeDisplay: {
    textAlign: 'center',
    fontWeight: '600',
    fontSize: 14,
  },
  // Buy In/Out Styles
  buyInOutSection: {
    marginTop: spacing.md,
  },
  buyInOutDescription: {
    marginTop: 2,
    marginLeft: spacing.sm,
  },
  buyInOutCard: {
    borderRadius: 12,
    marginTop: spacing.md,
    elevation: 1,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  buyInOutRestSection: {
    marginBottom: spacing.md,
  },
  buyInOutExample: {
    padding: spacing.md,
    borderRadius: 8,
    borderWidth: 1,
  },
  exampleLabel: {
    fontWeight: 'bold',
    marginBottom: spacing.sm,
  },
  flowStep: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: spacing.xs,
  },
  flowNumber: {
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.sm,
  },
  flowNumberText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  flowText: {
    flex: 1,
  },
});

export default CreateEditWorkoutScreen;
