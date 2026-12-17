import React, { useState, useRef } from 'react';
import { View, ScrollView, StyleSheet, TouchableOpacity, PanResponder, Platform } from 'react-native';
import { Text, Button, Card, useTheme, Portal, Dialog, TextInput, Snackbar } from 'react-native-paper';
import { RootStackScreenProps } from '../../types/navigation';
import ViewShot from 'react-native-view-shot';
import { useWorkoutHistoryStore } from '../../store/workoutHistoryStore';
import { formatTime } from '../../utils/calculations';
import { getWorkoutStrategy } from '../../utils/ladderStrategies';
import { spacing } from '../../constants/theme';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { ShareableWorkoutCard } from '../../components/ShareableWorkoutCard';
import WorkoutInsights from '../../components/WorkoutInsights';
import { shareWorkoutImage } from '../../utils/shareUtils';
import { formatAmount, measurementUnit, parseAmount } from '../../utils/measurement';
import { formatExerciseTotal, formatRoundLabel, getWorkoutResult } from '../../utils/workoutAmounts';

const formatTimeWithMs = (totalSeconds: number): { main: string; ms: string } => {
  const seconds = Math.floor(totalSeconds);
  const ms = Math.floor((totalSeconds - seconds) * 1000);
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  
  if (hours > 0) {
    return {
      main: `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`,
      ms: `.${ms.toString().padStart(3, '0')}`
    };
  }
  return {
    main: `${minutes}:${secs.toString().padStart(2, '0')}`,
    ms: `.${ms.toString().padStart(3, '0')}`
  };
};

const WorkoutCompleteScreen: React.FC<RootStackScreenProps<'WorkoutComplete'>> = ({ route, navigation }) => {
  const theme = useTheme();
  const { workoutHistory, savePartialRoundAmounts } = useWorkoutHistoryStore();
  const [activeTab, setActiveTab] = useState<'exercises' | 'rounds'>('exercises');
  const [showPartialDialog, setShowPartialDialog] = useState(route.params?.showPartialRoundInput || false);
  const [partialAmounts, setPartialAmounts] = useState<Record<number, string>>({});
  const [partialError, setPartialError] = useState('');
  const [savingPartial, setSavingPartial] = useState(false);
  const [isGeneratingImage, setIsGeneratingImage] = useState(false);
  const [snackbarVisible, setSnackbarVisible] = useState(false);
  const [snackbarMessage, setSnackbarMessage] = useState('');
  const shareViewRef = useRef<any>(null);

  // Swipe gesture handler
  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gestureState) => {
        // Only activate if horizontal swipe is significant
        return Math.abs(gestureState.dx) > 20 && Math.abs(gestureState.dx) > Math.abs(gestureState.dy);
      },
      onPanResponderRelease: (_, gestureState) => {
        // Swipe left (show rounds)
        if (gestureState.dx < -50 && activeTab === 'exercises') {
          setActiveTab('rounds');
        }
        // Swipe right (show exercises)
        else if (gestureState.dx > 50 && activeTab === 'rounds') {
          setActiveTab('exercises');
        }
      },
    })
  ).current;

  // Resolve the session by route identity; history order is not an identity contract.
  const completedWorkout = workoutHistory.find(workout => workout.id === route.params?.workoutId);

  const handleDone = () => {
    navigation.navigate('HomeTabs', { screen: 'Workouts' });
  };

  const handlePartialConfirm = async () => {
    if (!completedWorkout || savingPartial) return;
    const updatedExercises = [];
    for (const { exercise, amount } of partialTargets) {
      const input = partialAmounts[exercise.position]?.trim() || '0';
      const partialAmount = parseAmount(input, exercise.measurement, { min: 0, max: amount });
      if (partialAmount === undefined) {
        setPartialError(`${exercise.name}: enter an amount from zero to ${formatAmount(exercise.measurement, amount)}.`);
        return;
      }
      updatedExercises.push({ ...exercise, partialAmount });
    }
    setSavingPartial(true);
    try {
      await savePartialRoundAmounts(completedWorkout.id, updatedExercises);
      setShowPartialDialog(false);
    } catch (error) {
      console.error('Failed to save partial amounts:', error);
      setPartialError('Could not save your partial round. Try again.');
    } finally {
      setSavingPartial(false);
    }
  };

  const handlePartialSkip = () => {
    if (!savingPartial) setShowPartialDialog(false);
  };

  const handleShare = async () => {
    if (!completedWorkout || !shareViewRef.current) return;

    setIsGeneratingImage(true);
    try {
      await shareWorkoutImage(shareViewRef.current, completedWorkout.templateName);
      setSnackbarMessage('Workout shared successfully!');
      setSnackbarVisible(true);
    } catch (error) {
      console.error('Share failed:', error);
      setSnackbarMessage('Failed to share workout. Please try again.');
      setSnackbarVisible(true);
    } finally {
      setIsGeneratingImage(false);
    }
  };

  if (!completedWorkout) {
    return (
      <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
        <Text>No workout data</Text>
        <Button onPress={handleDone}>Go Home</Button>
      </View>
    );
  }

  const result = getWorkoutResult(completedWorkout);
  const partialTargets = showPartialDialog ? getWorkoutStrategy(completedWorkout).getExercisesForRound(
    result.completedRounds + 1, completedWorkout.exercises,
  ) : [];

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.header}>
          <MaterialCommunityIcons name="check-circle" size={60} color={theme.colors.tertiary} />
          <Text variant="headlineMedium" style={styles.title}>
            Workout Complete!{(completedWorkout.variant || completedWorkout.participation) ? '\n' + completedWorkout.templateName : ''}
          </Text>
          <View style={styles.totalTimeContainer}>
            <Text variant="displaySmall" style={[styles.totalTime, { color: theme.colors.primary }]}>
              {formatTimeWithMs(completedWorkout.sessionSeconds ?? completedWorkout.totalTime).main}
            </Text>
            <Text variant="headlineSmall" style={[styles.totalTimeMs, { color: theme.colors.primary }]}>
              {formatTimeWithMs(completedWorkout.sessionSeconds ?? completedWorkout.totalTime).ms}
            </Text>
          </View>
        </View>

        <WorkoutInsights workout={completedWorkout} onEnterPartial={() => setShowPartialDialog(true)} />
        <Card style={styles.card}>
          <Card.Content>

            <View style={[styles.tabContainer, { borderBottomColor: theme.colors.outline }]}>
              <TouchableOpacity
                style={[
                  styles.tab,
                  activeTab === 'exercises' && [styles.activeTab, { borderBottomColor: theme.colors.primary }]
                ]}
                onPress={() => setActiveTab('exercises')}
              >
                <Text
                  variant="titleSmall"
                  style={[
                    styles.tabText,
                    { color: theme.colors.onSurfaceVariant },
                    activeTab === 'exercises' && [styles.activeTabText, { color: theme.colors.primary }]
                  ]}
                >
                  {completedWorkout.ladderType === 'emom' ? 'Prescribed Volume' : 'Exercise Summary'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.tab,
                  activeTab === 'rounds' && [styles.activeTab, { borderBottomColor: theme.colors.primary }]
                ]}
                onPress={() => setActiveTab('rounds')}
              >
                <Text
                  variant="titleSmall"
                  style={[
                    styles.tabText,
                    { color: theme.colors.onSurfaceVariant },
                    activeTab === 'rounds' && [styles.activeTabText, { color: theme.colors.primary }]
                  ]}
                >
                  Round Times
                </Text>
              </TouchableOpacity>
            </View>

            <View {...panResponder.panHandlers} style={styles.swipeContainer}>
              {activeTab === 'exercises' ? (
                <View style={styles.tabContent}>
                  {result.entries.map(({ key, name, exercise, amount }) => (
                    <View key={key} style={[styles.exerciseSummaryItem, { borderBottomColor: theme.colors.outline }]}>
                      <Text variant="bodyLarge" style={styles.exerciseName}>{name}</Text>
                      <Text variant="bodyLarge" style={[styles.exerciseTotalText, { color: theme.colors.tertiary }]}>
                        {formatExerciseTotal(exercise, amount)}
                      </Text>
                    </View>
                  ))}
                  {result.totalDistance && (
                    <Text variant="titleSmall" style={{ marginTop: spacing.sm }}>Total distance · {result.totalDistance}</Text>
                  )}
                </View>
              ) : (
                <View style={styles.tabContent}>
                  {completedWorkout.ladderType === 'emom' && (
                    <View style={[styles.roundItem, { borderBottomColor: theme.colors.outline }]}>
                      <Text variant="bodyLarge">Cycles</Text>
                      <Text variant="bodyLarge" style={[styles.roundTime, { color: theme.colors.primary }]}>{completedWorkout.emomCycles}</Text>
                    </View>
                  )}
                  {completedWorkout.rounds.map(round => {
                    const time = formatTimeWithMs(round.duration);
                    return (
                      <View key={`${round.kind ?? 'main'}-${round.roundNumber}`} style={[styles.roundItem, { borderBottomColor: theme.colors.outline }]}>
                        <Text variant="bodyLarge">{formatRoundLabel(round, completedWorkout)}</Text>
                        <Text variant="bodyLarge" style={[styles.roundTime, { color: theme.colors.primary }]}>{time.main}{time.ms}</Text>
                      </View>
                    );
                  })}
                </View>
              )}
            </View>
          </Card.Content>
        </Card>
      </ScrollView>

      <View style={styles.buttonContainer}>
        <Button
          mode="outlined"
          onPress={handleShare}
          style={[styles.shareButton, { borderColor: theme.colors.primary }]}
          contentStyle={styles.shareButtonContent}
          icon="share-variant"
          loading={isGeneratingImage}
          disabled={isGeneratingImage}
        >
          Share Results
        </Button>
        
        <Button
          mode="contained"
          onPress={handleDone}
          style={styles.doneButton}
          contentStyle={styles.doneButtonContent}
          textColor='#fff'
        >
          Done
        </Button>
      </View>

      {/* Hidden ViewShot for generating shareable image */}
      <ViewShot 
        ref={shareViewRef} 
        style={styles.hiddenShareView}
        options={{ format: 'png', quality: 1 }}
      >
        {completedWorkout && <ShareableWorkoutCard workout={completedWorkout} />}
      </ViewShot>

      {/* Partial Round Input Dialog for AMRAP */}
      <Portal>
        <Dialog visible={showPartialDialog} onDismiss={handlePartialSkip} dismissable={!savingPartial}>
          <Dialog.Title>Partial round</Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium">Enter what you completed in the final round. Blank fields count as zero.</Text>
          </Dialog.Content>
          <Dialog.ScrollArea>
            <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: 290 }} contentContainerStyle={{ paddingVertical: spacing.sm }}>
              {partialTargets.map(({ exercise }) => (
                <TextInput
                  key={exercise.position}
                  mode="outlined"
                  label={exercise.name}
                  accessibilityLabel={`${exercise.name} in ${measurementUnit(exercise.measurement)}`}
                  value={partialAmounts[exercise.position] ?? ''}
                  onChangeText={value => {
                    setPartialAmounts(previous => ({ ...previous, [exercise.position]: value }));
                    setPartialError('');
                  }}
                  keyboardType={exercise.measurement.type === 'distance' && exercise.measurement.displayUnit === 'km' ? 'decimal-pad' : 'number-pad'}
                  style={{ marginBottom: spacing.sm }}
                  right={<TextInput.Affix text={measurementUnit(exercise.measurement)} />}
                />
              ))}
              {partialError ? <Text style={{ color: theme.colors.error }} accessibilityLiveRegion="polite">{partialError}</Text> : null}
            </ScrollView>
          </Dialog.ScrollArea>
          <Dialog.Actions>
            <Button onPress={handlePartialSkip} disabled={savingPartial}>Skip</Button>
            <Button onPress={handlePartialConfirm} loading={savingPartial} disabled={savingPartial}>Confirm</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

      {/* Snackbar for feedback */}
      <Snackbar
        visible={snackbarVisible}
        onDismiss={() => setSnackbarVisible(false)}
        duration={3000}
        action={{
          label: 'OK',
          onPress: () => setSnackbarVisible(false),
        }}
      >
        {snackbarMessage}
      </Snackbar>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: spacing.md,
    paddingBottom: spacing.xl,
  },
  header: {
    alignItems: 'center',
    marginVertical: spacing.md,
  },
  title: {
    marginTop: spacing.sm,
    fontWeight: 'bold',
  },
  totalTimeContainer: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginTop: spacing.xs,
  },
  totalTime: {
    fontWeight: 'bold',
  },
  totalTimeMs: {
    fontWeight: 'bold',
    opacity: 0.7,
  },
  card: {
    marginBottom: spacing.lg,
  },
  tabContainer: {
    flexDirection: 'row',
    marginTop: spacing.md,
    marginBottom: spacing.md,
    borderBottomWidth: 2,
  },
  tab: {
    flex: 1,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
    marginBottom: -2,
  },
  activeTab: {
  },
  tabText: {
    fontWeight: '500',
  },
  activeTabText: {
    fontWeight: 'bold',
  },
  swipeContainer: {
    minHeight: 100,
  },
  tabContent: {
    marginTop: spacing.sm,
  },
  exerciseSummaryItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
  },
  exerciseName: {
    flex: 1,
    marginRight: spacing.sm,
  },
  exerciseTotalText: {
    maxWidth: '62%',
    textAlign: 'right',
    fontWeight: 'bold',
  },
  roundItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
  },
  roundTime: {
    fontWeight: 'bold',
  },
  buttonContainer: {
    padding: spacing.md,
    paddingBottom: Platform.OS === 'android' ? 40 : spacing.xl,
    gap: spacing.sm,
  },
  shareButton: {
    borderWidth: 2,
  },
  shareButtonContent: {
    paddingVertical: spacing.sm,
  },
  doneButton: {
  },
  doneButtonContent: {
    paddingVertical: spacing.sm,
  },
  hiddenShareView: {
    position: 'absolute',
    left: -10000,
    top: -10000,
  },
});

export default WorkoutCompleteScreen;
