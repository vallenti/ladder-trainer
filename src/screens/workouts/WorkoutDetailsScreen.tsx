import WorkoutSetup from '../../components/WorkoutSetup';
import { bodyweightText } from '../../utils/weight';
import { useSettingsStore } from '../../store/settingsStore';
import { LoadSetup, prepareSession, requiresSetup, selectVariant } from '../../utils/workoutSetup';
import React, { useState } from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import { Text, Button, Card, Appbar, Portal, Dialog, useTheme, Chip, Divider } from 'react-native-paper';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { useWorkoutStore } from '../../store/workoutStore';
import { spacing } from '../../constants/theme';
import { DEFAULT_EXERCISE_LIMIT } from '../../constants/ladderDefaults';
import { Exercise } from '../../types';
import { formatAmount } from '../../utils/measurement';
import { getWorkoutStrategy } from '../../utils/ladderStrategies';
import { usesSharedLadder } from '../../utils/measurementMigration';
import { buyInOutAmount, formatExercisePrescription } from '../../utils/workoutAmounts';
import { formatDuration, formatEmomLabel, getEmomTotalDuration } from '../../utils/emom';

type RouteParams = {
  WorkoutDetails: {
    workoutId: string;
  };
};

const WorkoutDetailsScreen: React.FC = () => {
  const theme = useTheme();
  const navigation = useNavigation();
  const route = useRoute<RouteProp<RouteParams, 'WorkoutDetails'>>();
  const { getWorkout, deleteWorkout, updateWorkout } = useWorkoutStore();
  const [deleteDialogVisible, setDeleteDialogVisible] = useState(false);

  const base = getWorkout(route.params.workoutId);
  const [variant, select] = useState<string>();
  const preferred = useSettingsStore(s => s.preferredWeightUnit);
  const savedKg = useSettingsStore(s => s.bodyweightKg);
  const [draft, update] = useState<LoadSetup>();
  const setup = draft ?? { unit: preferred, bodyweightKg: savedKg, bodyweight: bodyweightText(savedKg, preferred), overrides: {}, increment: 0.01 };
  const workout = base && selectVariant(base, variant);
  const prepared = workout && prepareSession(workout, setup);

  if (!workout) {
    return (
      <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
        <Appbar.Header>
          <Appbar.BackAction onPress={() => navigation.goBack()} />
          <Appbar.Content title="Workout Not Found" />
        </Appbar.Header>
        <View style={styles.errorContainer}>
          <Text>Workout not found</Text>
        </View>
      </View>
    );
  }

  const handleEdit = () => {
    // @ts-ignore
    navigation.navigate('CreateEditWorkout', { workoutId: workout.id });
  };

  const handleDelete = async () => {
    await deleteWorkout(workout.id);
    setDeleteDialogVisible(false);
    navigation.goBack();
  };

  const handleStartWorkout = () => {
    // @ts-ignore
    navigation.navigate('Countdown', { workoutId: workout.id, prepared: prepared && { ...prepared, createdAt: undefined } });
  };

  const handleToggleBenchmark = async () => {
    await updateWorkout(workout.id, { isBenchmark: !workout.isBenchmark });
  };

  // Get ladder type display name
  const getLadderTypeDisplay = (): string => {
    switch (workout.ladderType) {
      case 'ascending':
        return 'Ascending Ladder';
      case 'descending':
        return 'Descending Ladder';
      case 'pyramid':
        return 'Pyramid Ladder';
      case 'reversepyramid':
        return 'Reverse Pyramid Ladder';
      case 'christmas':
        return 'Christmas Ladder';
      case 'flexible':
        return 'Flexible Ladder';
      case 'chipper':
        return 'Chipper';
      case 'amrap':
        return 'AMRAP';
      case 'forreps':
        return 'For Reps';
      case 'emom':
        return formatEmomLabel(workout.intervalSeconds);
      default:
        return workout.ladderType;
    }
  };

  const strategy = getWorkoutStrategy(workout);
  const rounds = workout.maxRounds || 0;
  const isEmom = workout.ladderType === 'emom';
  const isLongChipper = workout.ladderType === 'chipper' && rounds > DEFAULT_EXERCISE_LIMIT;
  const previewCount = isEmom ? workout.emomIntervals?.length ?? 0 : Math.min(rounds, 10);

  const getExerciseDisplay = (exercise: Exercise) => {
    const firstRound = workout.ladderType === 'christmas' || workout.ladderType === 'chipper'
      ? exercise.position
      : isEmom ? (workout.emomIntervals?.findIndex(interval =>
        interval.exercises.some(item => item.position === exercise.position)) ?? -1) + 1
      : 1;
    const entry = strategy.getExercisesForRound(firstRound, workout.exercises)
      .find(item => item.exercise.position === exercise.position);
    return entry ? formatExercisePrescription(exercise, entry.amount) : exercise.name;
  };

  const getProgression = (exercise: Exercise): string => {
    if (usesSharedLadder(workout.ladderType) && exercise.measurement.type === 'distance') {
      return exercise.distanceMode === 'ladder'
        ? `${formatAmount(exercise.measurement, exercise.amountPerRound ?? 0)} per ladder count`
        : 'Fixed distance';
    }
    const step = exercise.stepSize ?? 0;
    if (step > 0 && exercise.direction !== 'constant' && (workout.ladderType === 'amrap' || workout.ladderType === 'flexible')) {
      const prefix = exercise.direction === 'descending' ? '−' : '+';
      return `${prefix}${formatAmount(exercise.measurement, step)} per round`;
    }
    return '';
  };

  const generateDetailedRoundPreview = () => (
    <>
      {Array.from({ length: previewCount }, (_, index) => {
        const round = index + 1;
        const entries = strategy.getExercisesForRound(round, workout.exercises);
        return (
          <View key={round} style={styles.roundPreviewItem}>
            <Text variant="labelMedium" style={styles.roundNumber}>{isEmom ? 'Interval' : 'Round'} {round}</Text>
            {isEmom && entries.length === 0 && <Text variant="bodyMedium" style={styles.exerciseLineItem}>Rest</Text>}
            {entries.map(({ exercise, amount }) => (
              <Text key={exercise.position} variant="bodyMedium" style={styles.exerciseLineItem}>
                {formatExercisePrescription(exercise, amount)}
              </Text>
            ))}
          </View>
        );
      })}
      {isEmom && (
        <Text variant="bodySmall" style={styles.moreRounds}>
          {workout.emomCycles || 1} cycles · {formatDuration(getEmomTotalDuration(workout.intervalSeconds, workout.emomIntervals, workout.emomCycles))}
        </Text>
      )}
      {!isEmom && workout.ladderType !== 'amrap' && rounds > previewCount && (
        <Text variant="bodySmall" style={styles.moreRounds}>+{rounds - previewCount} more rounds</Text>
      )}
    </>
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <Appbar.Header>
        <Appbar.BackAction onPress={() => navigation.goBack()} />
        <Appbar.Content title={workout.name} />
        <Appbar.Action
          icon={workout.isBenchmark ? 'trophy' : 'trophy-outline'}
          onPress={handleToggleBenchmark}
          accessibilityLabel={workout.isBenchmark ? 'Remove benchmark' : 'Mark as benchmark'}
        />
        {!base?.variants && <Appbar.Action icon="pencil" onPress={handleEdit} />}
        <Appbar.Action icon="delete" onPress={() => setDeleteDialogVisible(true)} />
      </Appbar.Header>

      <ScrollView keyboardShouldPersistTaps="handled" style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        <View style={styles.content}>
          {base && requiresSetup(workout) && <WorkoutSetup base={base} workout={workout} setup={setup}
            update={update} select={select} copy={() => {
              // @ts-ignore Nested workout stack
              navigation.navigate('CreateEditWorkout', { copyId: base.id, variant: workout.variant });
            }} />}
          {!prepared && <Text>Enter a positive weight for each load before starting.</Text>}
          {/* Header Info Card */}
          <Card style={[styles.headerCard, { backgroundColor: theme.colors.primaryContainer }]}>
            <Card.Content>
              <Text variant="headlineSmall" style={[styles.workoutTypeTitle, { color: theme.colors.primary }]}>
                {getLadderTypeDisplay()}
              </Text>
              {workout.isBenchmark && (
                <Chip icon="trophy" compact style={styles.benchmarkChip}>
                  {workout.source === 'built-in' ? 'Built-in benchmark' : 'Benchmark workout'}
                </Chip>
              )}
              {workout.source === 'built-in' && workout.exercises.some(ex => /\d+\/[\d.]+ (lb|kg|in|ft|pood)/.test(ex.name)) && (
                <Text variant="bodySmall" style={{ color: theme.colors.onPrimaryContainer }}>
                  Paired targets show women’s then men’s values. Edit the workout to record the weight you use.
                </Text>
              )}
              <View style={styles.statsRow}>
                <View style={styles.statItem}>
                  <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>{workout.ladderType === 'emom' ? 'INTERVALS' : 'ROUNDS'}</Text>
                  <Text variant="titleLarge" style={{ color: theme.colors.onSurface, fontWeight: 'bold' }}>
                    {workout.ladderType === 'amrap' ? 'Max' : workout.maxRounds}
                  </Text>
                </View>
                <View style={styles.statDivider} />
                <View style={styles.statItem}>
                  <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>EXERCISES</Text>
                  <Text variant="titleLarge" style={{ color: theme.colors.onSurface, fontWeight: 'bold' }}>
                    {workout.exercises.length}
                  </Text>
                </View>
                <View style={styles.statDivider} />
                <View style={styles.statItem}>
                  <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>{workout.ladderType === 'emom' ? 'CYCLES' : 'REST'}</Text>
                  <Text variant="titleLarge" style={{ color: theme.colors.onSurface, fontWeight: 'bold' }}>
                    {workout.ladderType === 'emom' ? workout.emomCycles : workout.restPeriodSeconds === 0 ? 'None' : `${workout.restPeriodSeconds}s`}
                  </Text>
                </View>
                {workout.ladderType === 'amrap' && workout.timeCap && (
                  <>
                    <View style={styles.statDivider} />
                    <View style={styles.statItem}>
                      <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>TIME CAP</Text>
                      <Text variant="titleLarge" style={{ color: theme.colors.onSurface, fontWeight: 'bold' }}>
                        {Math.floor(workout.timeCap / 60)}:{(workout.timeCap % 60).toString().padStart(2, '0')}
                      </Text>
                    </View>
                  </>
                )}
              </View>
            </Card.Content>
          </Card>

          {/* Exercises Card */}
          <Card style={[styles.card, { backgroundColor: theme.colors.surface }]}>
            <Card.Content>
              <Text variant="titleMedium" style={styles.sectionTitle}>
                {workout.ladderType === 'emom' ? 'Work exercises' : 'Exercises'}
              </Text>

              {/* Buy In Exercise */}
              {workout.hasBuyInOut && workout.buyInOutExercise && (
                <>
                  <View style={[styles.buyInOutBadge, { backgroundColor: theme.colors.primaryContainer }]}>
                    <Text variant="labelSmall" style={{ color: theme.colors.primary, fontWeight: 'bold' }}>
                      BUY IN
                    </Text>
                  </View>
                  <View style={styles.exerciseRow}>
                    <View style={[styles.exerciseNumberBadge, { backgroundColor: theme.colors.primary }]}>
                      <Text style={[styles.exerciseNumber, { color: '#FFFFFF' }]}>B</Text>
                    </View>
                    <View style={styles.exerciseInfo}>
                      <Text variant="bodyLarge" style={styles.exerciseName}>
                        {formatExercisePrescription(workout.buyInOutExercise, buyInOutAmount(workout.buyInOutExercise))}
                      </Text>
                      <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                        Complete before starting main workout
                      </Text>
                    </View>
                  </View>
                  {workout.buyInOutRestSeconds && workout.buyInOutRestSeconds > 0 && (
                    <View style={[styles.restIndicator, { backgroundColor: theme.colors.surfaceVariant }]}>
                      <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                        ⏱️ Rest {workout.buyInOutRestSeconds}s
                      </Text>
                    </View>
                  )}
                  <Divider style={styles.buyInOutDivider} />
                </>
              )}

              {workout.exercises.map(exercise => {
                const progression = getProgression(exercise);
                return (
                  <View key={exercise.position} style={styles.exerciseRow}>
                    <View style={[styles.exerciseNumberBadge, { backgroundColor: theme.colors.primary }]}>
                      <Text style={[styles.exerciseNumber, { color: '#FFFFFF' }]}>
                        {workout.ladderType === 'christmas' || isLongChipper ? exercise.position : '⬤'}
                      </Text>
                    </View>
                    <View style={styles.exerciseInfo}>
                      <Text variant="bodyLarge" style={styles.exerciseName}>
                        {getExerciseDisplay(exercise)}
                      </Text>
                      {progression ? (
                        <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>{progression}</Text>
                      ) : null}
                    </View>
                  </View>
                );
              })}

              {/* Buy Out Exercise */}
              {workout.hasBuyInOut && workout.buyInOutExercise && (
                <>
                  <Divider style={styles.buyInOutDivider} />
                  {workout.buyInOutRestSeconds && workout.buyInOutRestSeconds > 0 && (
                    <View style={[styles.restIndicator, { backgroundColor: theme.colors.surfaceVariant }]}>
                      <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                        ⏱️ Rest {workout.buyInOutRestSeconds}s
                      </Text>
                    </View>
                  )}
                  <View style={[styles.buyInOutBadge, { backgroundColor: theme.colors.primaryContainer }]}>
                    <Text variant="labelSmall" style={{ color: theme.colors.primary, fontWeight: 'bold' }}>
                      BUY OUT
                    </Text>
                  </View>
                  <View style={styles.exerciseRow}>
                    <View style={[styles.exerciseNumberBadge, { backgroundColor: theme.colors.primary }]}>
                      <Text style={[styles.exerciseNumber, { color: '#FFFFFF' }]}>B</Text>
                    </View>
                    <View style={styles.exerciseInfo}>
                      <Text variant="bodyLarge" style={styles.exerciseName}>
                        {formatExercisePrescription(workout.buyInOutExercise, buyInOutAmount(workout.buyInOutExercise))}
                      </Text>
                      <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                        Complete after finishing main workout
                      </Text>
                    </View>
                  </View>
                </>
              )}
            </Card.Content>
          </Card>

          {/* Long chippers already show every station in order above. */}
          {!isLongChipper && <Card style={[styles.card, { backgroundColor: theme.colors.surface }]}>
            <Card.Content>
              <Text variant="titleMedium" style={styles.sectionTitle}>
                {workout.ladderType === 'emom' ? 'Interval Sequence' : 'Round-by-Round Preview'}
              </Text>
              <Text variant="bodySmall" style={[styles.previewSubtext, { color: theme.colors.onSurfaceVariant }]}>
                {workout.ladderType === 'emom' ? `Every ${formatDuration(workout.intervalSeconds || 60)}` : `What you'll do in each round`}
              </Text>
              <Divider style={styles.previewDivider} />
              {generateDetailedRoundPreview()}
            </Card.Content>
          </Card>}

          {/* Workout Configuration Card - hidden for ascending/descending/pyramid as info is shown per exercise */}
          {(workout.stepSize || workout.startingReps) && workout.ladderType !== 'flexible' && 
           workout.ladderType !== 'chipper' && workout.ladderType !== 'forreps' && workout.ladderType !== 'emom' &&
           workout.ladderType !== 'ascending' && workout.ladderType !== 'descending' && workout.ladderType !== 'pyramid' && workout.ladderType !== 'reversepyramid' && (
            <Card style={[styles.card, { backgroundColor: theme.colors.surface }]}>
              <Card.Content>
                <Text variant="titleMedium" style={styles.sectionTitle}>
                  Configuration
                </Text>
                <View style={styles.configRow}>
                  {workout.startingReps && (
                    <View style={styles.configItem}>
                      <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                        Starting ladder count
                      </Text>
                      <Text variant="bodyLarge">{workout.startingReps}</Text>
                    </View>
                  )}
                  {workout.stepSize && workout.ladderType !== 'amrap' && (
                    <View style={styles.configItem}>
                      <Text variant="labelSmall" style={{ color: theme.colors.onSurfaceVariant }}>
                        Step Size
                      </Text>
                      <Text variant="bodyLarge">{workout.stepSize}</Text>
                    </View>
                  )}
                </View>
              </Card.Content>
            </Card>
          )}
        </View>
      </ScrollView>

      <View style={[styles.buttonContainer, { backgroundColor: theme.colors.surface, borderTopColor: theme.colors.outline }]}>
        <Button
          mode="contained"
          disabled={!prepared}
          onPress={handleStartWorkout}
          icon="play"
          style={styles.startButton}
          contentStyle={styles.startButtonContent}
          buttonColor={theme.colors.primary}
          textColor="#FFFFFF"
        >
          Start Workout
        </Button>
      </View>

      <Portal>
        <Dialog 
          visible={deleteDialogVisible} 
          onDismiss={() => setDeleteDialogVisible(false)}
          style={{ backgroundColor: theme.colors.surface }}
        >
          <Dialog.Title>Delete Workout</Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium">
              Are you sure you want to delete "{workout.name}"? This action cannot be undone.
            </Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button 
              onPress={() => setDeleteDialogVisible(false)}
              buttonColor={theme.colors.primary}
              textColor="#FFFFFF"
              mode="contained"
            >
              Cancel
            </Button>
            <Button onPress={handleDelete} textColor={theme.colors.error}>Delete</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: spacing.md,
  },
  content: {
    padding: spacing.md,
  },
  headerCard: {
    marginBottom: spacing.md,
    elevation: 2,
  },
  workoutTypeTitle: {
    fontWeight: 'bold',
    marginBottom: spacing.md,
    textAlign: 'center',
  },
  benchmarkChip: {
    alignSelf: 'center',
    marginTop: -spacing.xs,
    marginBottom: spacing.md,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statDivider: {
    width: 1,
    height: 40,
    backgroundColor: '#00000020',
  },
  card: {
    marginBottom: spacing.md,
  },
  sectionTitle: {
    marginBottom: spacing.md,
    fontWeight: 'bold',
  },
  exerciseRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: spacing.md,
    paddingBottom: spacing.sm,
  },
  exerciseNumberBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  exerciseNumber: {
    fontWeight: 'bold',
    fontSize: 14
  },
  exerciseInfo: {
    flex: 1,
  },
  exerciseName: {
    fontWeight: '500',
    marginBottom: 4,
  },
  previewSubtext: {
    marginBottom: spacing.sm,
  },
  previewDivider: {
    marginBottom: spacing.md,
  },
  roundPreviewItem: {
    marginBottom: spacing.md,
    paddingLeft: spacing.sm,
  },
  roundNumber: {
    fontWeight: 'bold',
    marginBottom: 4,
  },
  exerciseLineItem: {
    marginLeft: spacing.md,
    marginBottom: 2,
  },
  moreRounds: {
    textAlign: 'center',
    fontStyle: 'italic',
    marginTop: spacing.sm,
    opacity: 0.7,
  },
  configRow: {
    flexDirection: 'row',
    gap: spacing.lg,
  },
  configItem: {
    flex: 1,
  },
  buttonContainer: {
    padding: spacing.md,
    borderTopWidth: 1,
  },
  startButton: {
    marginTop: 0,
  },
  startButtonContent: {
    paddingVertical: spacing.sm,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  buyInOutBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: 4,
    alignSelf: 'flex-start',
    marginBottom: spacing.sm,
    marginTop: spacing.xs,
  },
  buyInOutDivider: {
    marginVertical: spacing.md,
  },
  restIndicator: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 4,
    alignSelf: 'center',
    marginVertical: spacing.sm,
  },
});

export default WorkoutDetailsScreen;
