import { exerciseLabel } from '../../utils/workoutSetup';
import React, { useState, useEffect, useRef } from 'react';
import { View, ScrollView, StyleSheet, Platform, BackHandler, useWindowDimensions, Animated } from 'react-native';
import { Text, Button, Card, ProgressBar, Appbar, Portal, Dialog, IconButton, useTheme } from 'react-native-paper';
import { RootStackScreenProps } from '../../types/navigation';
import { useActiveWorkoutStore } from '../../store/activeWorkoutStore';
import { formatTime } from '../../utils/calculations';
import { getWorkoutStrategy } from '../../utils/ladderStrategies';
import { spacing } from '../../constants/theme';
import { DEFAULT_EXERCISE_LIMIT } from '../../constants/ladderDefaults';
import { formatAmount } from '../../utils/measurement';
import { buyInOutAmount, formatExercisePrescription } from '../../utils/workoutAmounts';
import * as Haptics from 'expo-haptics';
import { playSuccessSound } from '../../utils/soundUtils';
import { formatLoad } from '../../utils/weight';
import { formatEmomLabel } from '../../utils/emom';

const formatTimeWithMs = (totalSeconds: number): { main: string; ms: string } => {
  const seconds = Math.floor(totalSeconds);
  const ms = Math.floor((totalSeconds - seconds) * 100);
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  
  if (hours > 0) {
    return {
      main: `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`,
      ms: `.${ms.toString().padStart(2, '0')}`
    };
  }
  return {
    main: `${minutes}:${secs.toString().padStart(2, '0')}`,
    ms: `.${ms.toString().padStart(2, '0')}`
  };
};

const ActiveWorkoutScreen: React.FC<RootStackScreenProps<'ActiveWorkout'>> = ({ navigation }) => {
  const theme = useTheme();
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;
  
  const { 
    activeWorkout, 
    completeRound, 
    syncEmomProgress,
    startNextRound,
    startCurrentRound,
    startAmrapBuyOut,
    completeWorkout,
    completeBuyIn,
    completeBuyOut,
    isPaused: storePaused,
    elapsedTime: storeElapsedTime,
    totalPausedTime: storeTotalPausedTime,
    pauseWorkout,
    resumeWorkout,
    discardPausedWorkout,
    isMuted,
    toggleMute,
    isTimerFocusMode,
    setTimerFocusMode,
  } = useActiveWorkoutStore();
  const [elapsedTime, setElapsedTime] = useState(storeElapsedTime);
  const [isPaused, setIsPaused] = useState(storePaused);
  const [pauseDialogVisible, setPauseDialogVisible] = useState(storePaused);
  const [quitDialogVisible, setQuitDialogVisible] = useState(false);
  const [totalPausedTime, setTotalPausedTime] = useState(storeTotalPausedTime);
  const [frozenElapsedTime, setFrozenElapsedTime] = useState(storeElapsedTime);
  const [showSuccessCheckmark, setShowSuccessCheckmark] = useState(false);
  const lastEmomIntervalRef = useRef(0);
  const completingRef = useRef(false);
  const roundTransitionRef = useRef(false);

  // Animation refs
  const buttonScale = useRef(new Animated.Value(1)).current;
  const flashOpacity = useRef(new Animated.Value(0)).current;
  const checkmarkScale = useRef(new Animated.Value(0)).current;
  const checkmarkOpacity = useRef(new Animated.Value(0)).current;
  const roundNumberScale = useRef(new Animated.Value(1)).current;
  const progressBarWidth = useRef(new Animated.Value(0)).current;

  // Sync with store state when it changes (e.g., after loading paused workout)
  useEffect(() => {
    setIsPaused(storePaused);
    setElapsedTime(storeElapsedTime);
    setTotalPausedTime(storeTotalPausedTime);
    setFrozenElapsedTime(storeElapsedTime);
    setPauseDialogVisible(storePaused);
  }, [storePaused, storeElapsedTime, storeTotalPausedTime]);

  useEffect(() => {
    const timer = setInterval(() => {
      if (activeWorkout && !isPaused) {
        const totalElapsedMs = new Date().getTime() - activeWorkout.startTime.getTime();
        const elapsed = (totalElapsedMs / 1000) - totalPausedTime;
        setElapsedTime(elapsed);

        if (activeWorkout.ladderType === 'emom' && activeWorkout.intervalSeconds) {
          const completedIntervals = Math.min(Math.floor(elapsed / activeWorkout.intervalSeconds), activeWorkout.maxRounds);
          syncEmomProgress(completedIntervals);
          if (completedIntervals > lastEmomIntervalRef.current) {
            if (completedIntervals === lastEmomIntervalRef.current + 1) {
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
            }
            lastEmomIntervalRef.current = completedIntervals;
          }
          if (completedIntervals >= activeWorkout.maxRounds) {
            handleWorkoutComplete();
          }
        }
        
        // Check time cap for AMRAP workouts
        if (activeWorkout.ladderType === 'amrap' && !activeWorkout.amrapTimeCapReached
          && activeWorkout.timeCap && elapsed >= activeWorkout.timeCap) {
          // Time cap reached - trigger partial round completion
          handleTimeCapReached();
        }
      } else if (isPaused) {
        // Keep showing the frozen time while paused
        setElapsedTime(frozenElapsedTime);
      }
    }, 100);

    return () => clearInterval(timer);
  }, [activeWorkout, isPaused, totalPausedTime, frozenElapsedTime, syncEmomProgress]);

  // Handle Android back button
  useEffect(() => {
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!isPaused) {
        // Pause the workout when back button is pressed
        setFrozenElapsedTime(elapsedTime);
        setIsPaused(true);
        setPauseDialogVisible(true);
        pauseWorkout(elapsedTime, totalPausedTime);
        return true; // Prevent default back behavior
      }
      return false; // Allow default behavior when already paused
    });

    return () => backHandler.remove();
  }, [isPaused, elapsedTime, totalPausedTime, pauseWorkout]);

  if (!activeWorkout) {
    return (
      <View style={styles.container}>
        <Text>No active workout</Text>
      </View>
    );
  }

  const currentRound = activeWorkout.currentRoundIndex + 1;
  const totalRounds = activeWorkout.maxRounds;
  const isLongChipper = activeWorkout.ladderType === 'chipper' && totalRounds > DEFAULT_EXERCISE_LIMIT;
  const ladderStrategy = getWorkoutStrategy(activeWorkout);
  const isEmom = activeWorkout.ladderType === 'emom';
  const emomIntervalSeconds = activeWorkout.intervalSeconds || 60;
  const emomRemaining = isEmom
    ? elapsedTime >= activeWorkout.maxRounds * emomIntervalSeconds
      ? 0
      : Math.max(0, emomIntervalSeconds - (elapsedTime % emomIntervalSeconds))
    : elapsedTime;
  const emomSequenceIndex = isEmom && activeWorkout.emomIntervals?.length ? activeWorkout.currentRoundIndex % activeWorkout.emomIntervals.length : 0;
  const currentEmomInterval = isEmom ? activeWorkout.emomIntervals?.[emomSequenceIndex] : undefined;
  const nextEmomInterval = isEmom && currentRound < totalRounds && activeWorkout.emomIntervals?.length
    ? activeWorkout.emomIntervals[(emomSequenceIndex + 1) % activeWorkout.emomIntervals.length] : undefined;
  const emomCycle = isEmom && activeWorkout.emomIntervals?.length ? Math.floor(activeWorkout.currentRoundIndex / activeWorkout.emomIntervals.length) + 1 : 1;
  
  // Determine current phase: buy-in, main workout, or buy-out
  const hasBuyInOut = activeWorkout.hasBuyInOut && activeWorkout.buyInOutExercise;
  const isInBuyIn = hasBuyInOut && !activeWorkout.buyInCompleted;
  const isInBuyOut = hasBuyInOut && activeWorkout.buyInCompleted
    && (currentRound > totalRounds || activeWorkout.amrapTimeCapReached) && !activeWorkout.buyOutCompleted;
  const isInMainWorkout = !isInBuyIn && !isInBuyOut;
  
  const buyExercise = isInBuyIn || isInBuyOut ? activeWorkout.buyInOutExercise : undefined;
  const exercisesInRound = buyExercise
    ? [{ exercise: buyExercise, amount: buyInOutAmount(buyExercise) }]
    : ladderStrategy.getExercisesForRound(currentRound, activeWorkout.exercises);
  const nextStation = isLongChipper && !buyExercise && currentRound < totalRounds
    ? ladderStrategy.getExercisesForRound(currentRound + 1, activeWorkout.exercises)[0]
    : undefined;
  const nextEmomExercise = nextEmomInterval?.exercises[0];
  const progress = activeWorkout.currentRoundIndex / totalRounds;

  // Animation functions
  const triggerSuccessFeedback = async () => {
    // Haptic feedback
    try {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (error) {
      console.warn('Haptic feedback not available:', error);
    }

    // Success sound (only if not muted)
    if (!isMuted) {
      playSuccessSound();
    }

    // Button press animation
    Animated.sequence([
      Animated.timing(buttonScale, {
        toValue: 0.95,
        duration: 100,
        useNativeDriver: true,
      }),
      Animated.timing(buttonScale, {
        toValue: 1,
        duration: 100,
        useNativeDriver: true,
      }),
    ]).start();

    // Flash screen animation
    Animated.sequence([
      Animated.timing(flashOpacity, {
        toValue: 0.3,
        duration: 150,
        useNativeDriver: true,
      }),
      Animated.timing(flashOpacity, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start();

    // Success checkmark animation
    setShowSuccessCheckmark(true);
    Animated.parallel([
      Animated.sequence([
        Animated.timing(checkmarkScale, {
          toValue: 1.2,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.timing(checkmarkScale, {
          toValue: 1,
          duration: 100,
          useNativeDriver: true,
        }),
      ]),
      Animated.sequence([
        Animated.timing(checkmarkOpacity, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.delay(400),
        Animated.timing(checkmarkOpacity, {
          toValue: 0,
          duration: 300,
          useNativeDriver: true,
        }),
      ]),
    ]).start(() => {
      setShowSuccessCheckmark(false);
      checkmarkScale.setValue(0);
    });

    // Round number animation
    Animated.sequence([
      Animated.timing(roundNumberScale, {
        toValue: 1.3,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.spring(roundNumberScale, {
        toValue: 1,
        friction: 3,
        tension: 40,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const handleRoundComplete = async () => {
    if (roundTransitionRef.current || completingRef.current) return;
    roundTransitionRef.current = true;
    try {
      await triggerSuccessFeedback();
      if (completingRef.current) return;

      if (isInBuyIn) {
        // Complete buy-in
        completeBuyIn();

        // Check if there's a rest period after buy-in
        if (activeWorkout.buyInOutRestSeconds && activeWorkout.buyInOutRestSeconds > 0) {
          navigation.navigate('Rest', {
            workoutId: activeWorkout.id,
            restDuration: activeWorkout.buyInOutRestSeconds,
            nextPhase: 'main'
          });
        } else {
          startCurrentRound();
        }
      } else if (isInMainWorkout && currentRound < totalRounds) {
        // Complete current round of main workout
        completeRound();

        if (activeWorkout.restPeriodSeconds > 0) {
          // Go to rest screen
          navigation.navigate('Rest', { workoutId: activeWorkout.id });
        } else {
          // Start next round immediately
          startNextRound();
        }
      } else if (isInMainWorkout && currentRound >= totalRounds) {
        // Main workout complete
        completeRound();

        if (hasBuyInOut) {
          // Proceed to buy-out - increment round to trigger buy-out phase
          startNextRound();

          if (activeWorkout.buyInOutRestSeconds && activeWorkout.buyInOutRestSeconds > 0) {
            navigation.navigate('Rest', {
              workoutId: activeWorkout.id,
              restDuration: activeWorkout.buyInOutRestSeconds,
              nextPhase: 'buyout'
            });
          }
        } else {
          // No buy-out, workout complete
          await handleWorkoutComplete();
        }
      } else if (isInBuyOut) {
        // Complete buy-out and finish workout
        completeBuyOut();
        await handleWorkoutComplete(activeWorkout.rounds.some(round => round.kind === 'partial'));
      }
    } finally {
      roundTransitionRef.current = false;
    }
  };

  const handleWorkoutComplete = async (includePartialRound = false) => {
    if (completingRef.current) return;
    completingRef.current = true;
    try {
      if (includePartialRound) completeRound('partial');
      await completeWorkout();
      const params = { workoutId: activeWorkout.id, showPartialRoundInput: includePartialRound };
      if (navigation.isFocused()) navigation.replace('WorkoutComplete', params);
      else navigation.navigate('WorkoutComplete', params);
    } catch (error) {
      completingRef.current = false;
      console.error('Failed to finish workout:', error);
    }
  };

  const handleTimeCapReached = () => {
    if (isInBuyOut || completingRef.current) return;
    const { currentRoundStartTime } = useActiveWorkoutStore.getState();
    const alreadyCaptured = activeWorkout.rounds.some(round => round.kind === 'partial');
    if (hasBuyInOut && isInMainWorkout && activeWorkout.buyInCompleted && !activeWorkout.buyOutCompleted) {
      startAmrapBuyOut();
      if (activeWorkout.buyInOutRestSeconds) {
        navigation.navigate('Rest', {
          workoutId: activeWorkout.id,
          restDuration: activeWorkout.buyInOutRestSeconds,
          nextPhase: 'buyout',
        });
      } else {
        startCurrentRound();
        if (!navigation.isFocused()) navigation.goBack();
      }
      return;
    }
    handleWorkoutComplete(Boolean(isInMainWorkout && (currentRoundStartTime || alreadyCaptured)));
  };

  const handleQuit = () => {
    setQuitDialogVisible(false);
    navigation.navigate('HomeTabs', { screen: 'Workouts' });
  };

  const handlePause = () => {
    setFrozenElapsedTime(elapsedTime);
    setIsPaused(true);
    setPauseDialogVisible(true);
    // Save to store for persistence
    pauseWorkout(elapsedTime, totalPausedTime);
  };

  const handleResume = () => {
    resumeWorkout();
    // Get the updated totalPausedTime from the store after resume
    setTimeout(() => {
      const store = useActiveWorkoutStore.getState();
      setTotalPausedTime(store.totalPausedTime);
      setIsPaused(false);
      setPauseDialogVisible(false);
    }, 0);
  };

  const handleStopAndDiscard = async () => {
    await discardPausedWorkout();
    setPauseDialogVisible(false);
    navigation.navigate('HomeTabs', { screen: 'Workouts' });
  };

  const toggleViewMode = () => {
    setTimerFocusMode(!isTimerFocusMode);
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <View style={[styles.timerContainer, { backgroundColor: theme.colors.surface }]}>
        <View style={styles.timerRow}>
          {!isEmom ? <IconButton
            icon={isMuted ? "volume-off" : "volume-high"}
            size={28}
            iconColor={theme.colors.primary}
            onPress={toggleMute}
            style={styles.muteButton}
            hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}
          /> : <View style={styles.muteButton} />}
          <IconButton
            icon={isTimerFocusMode ? "format-list-bulleted" : "timer"}
            size={28}
            iconColor={theme.colors.primary}
            onPress={toggleViewMode}
            style={styles.toggleButton}
            hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}
          />
          {!isTimerFocusMode && (
            <View style={styles.timerContent}>
              <View style={styles.timerTextContainer}>
                <Text 
                  variant="displayMedium"
                  style={[styles.timer, { color: theme.colors.primary }]}
                >
                  {formatTimeWithMs(isEmom ? emomRemaining : elapsedTime).main}
                </Text>
                <Text 
                  variant="headlineSmall"
                  style={[styles.timerMs, { color: theme.colors.primary }]}
                >
                  {formatTimeWithMs(isEmom ? emomRemaining : elapsedTime).ms}
                </Text>
              </View>
              {isPaused && (
                <Text 
                  variant="bodyMedium"
                  style={[styles.pausedLabel, { color: theme.colors.error }]}
                >
                  PAUSED
                </Text>
              )}
            </View>
          )}
          {isTimerFocusMode && <View style={[styles.timerContent, styles.timerContentPlaceholder]} />}
          <IconButton
            icon={isPaused ? "play" : "pause"}
            size={28}
            iconColor={theme.colors.primary}
            onPress={handlePause}
            disabled={isPaused}
            style={styles.pauseButton}
            hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}
          />
        </View>
      </View>

      {/* Progress Bar */}
      <View style={styles.progressBarContainer}>
        <ProgressBar
          progress={
            isEmom
              ? Math.min(elapsedTime / (activeWorkout.maxRounds * emomIntervalSeconds), 1)
              : activeWorkout.ladderType === 'amrap' && activeWorkout.timeCap
              ? Math.min(elapsedTime / activeWorkout.timeCap, 1)
              : activeWorkout.currentRoundIndex / totalRounds
          }
          color={theme.colors.primary}
          style={styles.progressBar}
        />
      </View>

      {/* Exercise List View - Hidden in Timer Focus Mode */}
      {!isTimerFocusMode && (
        <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        <Card style={[styles.card, { backgroundColor: theme.colors.surface }]}>
          <Card.Content>
            {/* Phase Indicator */}
            {(isInBuyIn || isInBuyOut) && (
              <View style={[styles.phaseIndicator, { backgroundColor: theme.colors.primaryContainer }]}>
                <Text variant="labelLarge" style={[styles.phaseText, { color: theme.colors.primary }]}>
                  {isInBuyIn ? 'BUY IN PHASE' : 'BUY OUT PHASE'}
                </Text>
              </View>
            )}
            {isEmom ? (
              <>
                <Text variant="titleMedium" style={styles.cardTitle}>{formatEmomLabel(emomIntervalSeconds)} · Cycle {emomCycle} of {activeWorkout.emomCycles}</Text>
                <Text variant="bodyMedium" style={{ textAlign: 'center', color: theme.colors.onSurfaceVariant, marginBottom: spacing.md }}>Interval {emomSequenceIndex + 1} of {activeWorkout.emomIntervals?.length} · Total {currentRound} of {totalRounds}</Text>
                {currentEmomInterval?.type === 'rest' ? (
                  <Text variant="displaySmall" style={{ textAlign: 'center', color: theme.colors.primary, fontWeight: 'bold' }}>REST</Text>
                ) : exercisesInRound.map(({ exercise, amount }) => (
                  <View key={exercise.position} style={[styles.exerciseRow, { borderBottomColor: theme.colors.outline }]}>
                    <View style={styles.amountContainer}><Text variant="titleLarge" style={[styles.amount, { color: theme.colors.primary }]}>{formatAmount(exercise.measurement, amount)}</Text></View>
                    <Text variant="bodyLarge" style={styles.exerciseName}>
                      {exerciseLabel(exercise)}{formatLoad(exercise.load) ? ` · ${formatLoad(exercise.load)}` : ''}
                    </Text>
                  </View>
                ))}
                <Text variant="bodyMedium" style={{ textAlign: 'center', color: theme.colors.onSurfaceVariant, marginTop: spacing.lg }}>
                  {nextEmomInterval?.type === 'rest' ? 'Next · Rest' : nextEmomExercise
                    ? `Next · ${formatExercisePrescription(nextEmomExercise, nextEmomExercise.amountPerRound ?? 0)}`
                    : 'Final interval'}
                </Text>
              </>
            ) : activeWorkout.ladderType === 'chipper' && !isLongChipper && !buyExercise ? (
              <>
                <Animated.View style={{ transform: [{ scale: roundNumberScale }] }}>
                  <Text variant="titleMedium" style={styles.cardTitle}>
                    {isInBuyIn ? 'Complete Buy In Exercise' : isInBuyOut ? 'Complete Buy Out Exercise' : `${currentRound} of ${totalRounds} Complete`}
                  </Text>
                </Animated.View>
                {activeWorkout.exercises.map((exercise, index) => {
                  const roundNumber = index + 1;
                  const isCompleted = roundNumber <= currentRound - 1;
                  const isCurrent = roundNumber === currentRound;
                  
                  return (
                    <View 
                      key={exercise.position} 
                      style={[
                        styles.exerciseRow,
                        { borderBottomColor: theme.colors.outline },
                        isCurrent && [
                          styles.newExerciseRow,
                          { 
                            backgroundColor: theme.dark 
                              ? 'rgba(255, 140, 97, 0.15)'
                              : 'rgba(255, 107, 53, 0.1)',
                            borderLeftColor: theme.colors.primary
                          }
                        ],
                        isCompleted && styles.completedExerciseRow
                      ]}
                    >
                      <View style={styles.amountContainer}>
                        {isCompleted ? (
                          <Text variant="titleLarge" style={[styles.checkmark, { color: theme.colors.primary }]}>
                            ✓
                          </Text>
                        ) : (
                          <Text variant="titleLarge" style={[
                            styles.amount,
                            { color: theme.colors.primary },
                            isCurrent && { fontWeight: 'bold' }
                          ]}>
                            {formatAmount(exercise.measurement, exercise.fixedAmount ?? 0)}
                          </Text>
                        )}
                      </View>
                      <Text variant="bodyLarge" style={[
                        styles.exerciseName,
                        { color: theme.colors.onSurface },
                        isCurrent && { fontWeight: 'bold' },
                        isCompleted && { textDecorationLine: 'line-through', opacity: 0.6 }
                      ]}>
                        {exerciseLabel(exercise)}{formatLoad(exercise.load) ? ` · ${formatLoad(exercise.load)}` : ''}
                      </Text>
                    </View>
                  );
                })}
              </>
            ) : (
              <>
                <Animated.View style={{ transform: [{ scale: roundNumberScale }] }}>
                  <Text variant="titleMedium" style={styles.cardTitle}>
                    {isInBuyIn 
                      ? 'Complete Buy In Exercise' 
                      : isInBuyOut 
                      ? 'Complete Buy Out Exercise' 
                      : activeWorkout.ladderType === 'amrap' 
                      ? `Round ${currentRound}` 
                      : isLongChipper
                      ? `Station ${currentRound} of ${totalRounds}`
                      : `Round ${currentRound} of ${totalRounds}`}
                  </Text>
                </Animated.View>
                {exercisesInRound.map(({ exercise, amount }) => {
                  const isNewExercise = activeWorkout.ladderType === 'christmas' && exercise.position === currentRound;
                  return (
                    <View 
                      key={exercise.position} 
                      style={[
                        styles.exerciseRow,
                        { borderBottomColor: theme.colors.outline },
                        isNewExercise && [
                          styles.newExerciseRow,
                          { 
                            backgroundColor: theme.dark 
                              ? 'rgba(255, 140, 97, 0.15)'
                              : 'rgba(255, 107, 53, 0.1)',
                            borderLeftColor: theme.colors.primary
                          }
                        ]
                      ]}
                    >
                      <View style={styles.amountContainer}>
                        <Text variant="titleLarge" style={[
                          styles.amount,
                          { color: theme.colors.primary },
                          isNewExercise && { fontWeight: 'bold' }
                        ]}>
                          {formatAmount(exercise.measurement, amount)}
                        </Text>
                      </View>
                      <Text variant="bodyLarge" style={[
                        styles.exerciseName,
                        { color: theme.colors.onSurface },
                        isNewExercise && { fontWeight: 'bold' }
                      ]}>
                        {exerciseLabel(exercise)}{formatLoad(exercise.load) ? ` · ${formatLoad(exercise.load)}` : ''}
                      </Text>
                    </View>
                  );
                })}
                {nextStation && (
                  <Text variant="bodyMedium" style={{ marginTop: spacing.md }}>
                    Next · {formatExercisePrescription(nextStation.exercise, nextStation.amount)}
                  </Text>
                )}
              </>
            )}
          </Card.Content>
        </Card>
      </ScrollView>
      )}

      {/* Timer Focus Mode - Show centered large timer */}
      {isTimerFocusMode && (
        <View style={[
          styles.timerFocusContent,
          isLandscape && styles.timerFocusContentLandscape
        ]}>
          <View style={styles.timerFocusDisplay}>
            <View style={[
              styles.timerTextContainer,
              isLandscape && styles.timerTextContainerLandscape
            ]}>
              <Text 
                variant="displayLarge"
                style={[
                  styles.timer, 
                  { color: theme.colors.primary },
                  styles.timerFocus,
                  isLandscape && styles.timerLandscape
                ]}
              >
                {formatTimeWithMs(isEmom ? emomRemaining : elapsedTime).main}
              </Text>
              <Text 
                variant="headlineLarge"
                style={[
                  styles.timerMs, 
                  { color: theme.colors.primary },
                  styles.timerMsFocus,
                  isLandscape && styles.timerMsLandscape
                ]}
              >
                {formatTimeWithMs(isEmom ? emomRemaining : elapsedTime).ms}
              </Text>
            </View>
            {isPaused && (
              <Text 
                variant="headlineSmall"
                style={[
                  styles.pausedLabel, 
                  { color: theme.colors.error },
                  styles.pausedLabelFocus
                ]}
              >
                PAUSED
              </Text>
            )}
          </View>
        </View>
      )}

      {!isEmom && <View style={[
        isTimerFocusMode ? styles.buttonContainerFocus : styles.buttonContainer,
        isLandscape && styles.buttonContainerLandscape,
        { 
          backgroundColor: theme.colors.surface, 
          borderTopColor: theme.colors.outline,
          shadowColor: theme.colors.shadow 
        }
      ]}>
        <Animated.View style={{ transform: [{ scale: buttonScale }] }}>
          <Button
            mode="contained"
            onPress={handleRoundComplete}
            style={styles.completeButton}
            contentStyle={isTimerFocusMode ? styles.completeButtonContentFocus : styles.completeButtonContent}
            buttonColor={theme.colors.primary}
            textColor="#FFFFFF"
            labelStyle={isTimerFocusMode && styles.completeButtonLabelFocus}
          >
            {isInBuyIn 
              ? 'Complete Buy In' 
              : isInBuyOut 
              ? 'Complete Buy Out & Finish' 
              : currentRound >= totalRounds 
              ? (hasBuyInOut ? 'Complete Final Round' : 'Finish Workout') 
              : 'Complete Round'}
          </Button>
        </Animated.View>
      </View>}

      <Portal>
        <Dialog visible={pauseDialogVisible && navigation.isFocused()} onDismiss={handleResume}>
          <Dialog.Title>Workout Paused</Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium">
              Take a breather! Your progress is saved. Resume when you're ready or stop to discard this workout.
            </Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={handleStopAndDiscard} textColor={theme.colors.error}>
              Stop & Discard
            </Button>
            <Button onPress={handleResume} mode="contained" buttonColor={theme.colors.primary}>
              Resume
            </Button>
          </Dialog.Actions>
        </Dialog>

        <Dialog visible={quitDialogVisible} onDismiss={() => setQuitDialogVisible(false)}>
          <Dialog.Title>Quit Workout?</Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium">
              Are you sure you want to quit? Your progress will not be saved.
            </Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setQuitDialogVisible(false)}>Cancel</Button>
            <Button onPress={handleQuit} textColor={theme.colors.error}>Quit</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

      {/* Flash overlay for visual feedback */}
      <Animated.View
        style={[
          styles.flashOverlay,
          {
            opacity: flashOpacity,
            backgroundColor: theme.colors.primary,
          },
        ]}
        pointerEvents="none"
      />

      {/* Success checkmark overlay */}
      {showSuccessCheckmark && (
        <Animated.View
          style={[
            styles.checkmarkOverlay,
            {
              opacity: checkmarkOpacity,
              transform: [{ scale: checkmarkScale }],
            },
          ]}
          pointerEvents="none"
        >
          <View style={[styles.checkmarkCircle, { backgroundColor: theme.colors.primary }]}>
            <Text style={styles.checkmarkText}>✓</Text>
          </View>
        </Animated.View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  timerContainer: {
    paddingTop: Platform.OS === 'android' ? 50 : 20,
    paddingBottom: spacing.md,
    alignItems: 'center',
    marginBottom: 0,
  },
  timerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    paddingHorizontal: spacing.md,
  },
  timerContent: {
    alignItems: 'center',
    flex: 1,
    minHeight: 50,
  },
  timerContentPlaceholder: {
    minHeight: 50,
  },
  timerTextContainer: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  timer: {
    fontWeight: 'bold',
  },
  timerMs: {
    fontWeight: 'bold',
    opacity: 0.7,
  },
  pausedLabel: {
    fontWeight: 'bold',
    marginTop: spacing.xs,
  },
  muteButton: {
    position: 'absolute',
    left: spacing.md,
  },
  toggleButton: {
    position: 'absolute',
    right: spacing.md + 48,
  },
  pauseButton: {
    position: 'absolute',
    right: spacing.md,
  },
  progressBarContainer: {
    width: '100%',
    paddingHorizontal: 0,
  },
  progressBar: {
    height: 6,
    borderRadius: 0,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: spacing.md,
    paddingBottom: spacing.sm,
  },
  // Timer Focus Mode Content Area
  timerFocusContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    overflow: 'visible',
  },
  timerFocusContentLandscape: {
    paddingHorizontal: spacing.xl,
  },
  timerFocusDisplay: {
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  card: {
    marginBottom: 0,
  },
  cardTitle: {
    marginBottom: spacing.sm,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  exerciseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.xs,
    paddingLeft: spacing.xs + 4,
    borderBottomWidth: 1,
    borderLeftWidth: 4,
    borderLeftColor: 'transparent',
  },
  newExerciseRow: {
    borderLeftWidth: 4,
    borderRadius: 4,
    marginVertical: 2,
  },
  amountContainer: {
    flexShrink: 1,
    minWidth: 48,
    maxWidth: '60%',
    marginRight: spacing.sm,
  },
  amount: {
    flexShrink: 1,
    fontWeight: 'bold',
  },
  checkmark: {
    fontWeight: 'bold',
    fontSize: 28,
  },
  completedExerciseRow: {
    opacity: 0.7,
  },
  newExerciseText: {
    fontWeight: 'bold',
  },
  exerciseName: {
    flex: 1,
  },
  buttonContainer: {
    padding: spacing.md,
    paddingBottom: Platform.OS === 'android' ? 40 : spacing.md,
    borderTopWidth: 1,
    elevation: 8,
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  completeButton: {
    marginTop: 0,
  },
  completeButtonContent: {
    paddingVertical: spacing.sm,
  },
  // Timer Focus Mode Styles
  timerTextContainerLandscape: {
    transform: [{ scale: 1.2 }],
  },
  timerFocus: {
    fontSize: 96,
    fontWeight: 'bold',
    lineHeight: 110,
    includeFontPadding: false,
  },
  timerLandscape: {
    fontSize: 120,
    lineHeight: 140,
  },
  timerMsFocus: {
    fontSize: 48,
    opacity: 0.8,
    lineHeight: 58,
    includeFontPadding: false,
  },
  timerMsLandscape: {
    fontSize: 56,
    lineHeight: 68,
  },
  pausedLabelFocus: {
    fontSize: 32,
    fontWeight: 'bold',
    marginTop: spacing.md,
    letterSpacing: 4,
  },
  buttonContainerFocus: {
    padding: spacing.md,
    paddingBottom: Platform.OS === 'android' ? 40 : spacing.md,
    borderTopWidth: 1,
    elevation: 8,
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
  },
  buttonContainerLandscape: {
    paddingVertical: spacing.sm,
    paddingBottom: Platform.OS === 'android' ? spacing.md : spacing.sm,
  },
  completeButtonContentFocus: {
    paddingVertical: spacing.md,
  },
  completeButtonLabelFocus: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  phaseIndicator: {
    padding: spacing.sm,
    borderRadius: 8,
    marginBottom: spacing.md,
    alignItems: 'center',
  },
  phaseText: {
    fontWeight: 'bold',
    fontSize: 16,
    letterSpacing: 1,
  },
  // Success feedback animations
  flashOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 1000,
  },
  checkmarkOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1001,
  },
  checkmarkCircle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 10,
  },
  checkmarkText: {
    fontSize: 64,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
});

export default ActiveWorkoutScreen;
