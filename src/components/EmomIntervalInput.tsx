import React from 'react';
import { View, StyleSheet, ScrollViewInstance } from 'react-native';
import { Card, IconButton, Text, useTheme } from 'react-native-paper';
import { EmomInterval, Exercise } from '../types';
import { spacing } from '../constants/theme';
import ExerciseInput from './ExerciseInput';

interface Props {
  grouped?: boolean;
  interval: EmomInterval;
  onChangeExercise: (exercise: Exercise) => void;
  onDelete: () => void;
  onDuplicate: () => void;
  dragHandle?: React.ReactNode;
  canDelete: boolean;
  duplicateDisabled?: boolean;
  scrollViewRef: React.RefObject<ScrollViewInstance | null>;
}

const EmomIntervalInput: React.FC<Props> = ({ grouped, interval, onChangeExercise, onDelete, onDuplicate, dragHandle, canDelete, duplicateDisabled, scrollViewRef }) => {
  const theme = useTheme();
  const actions = (
    <View style={styles.actions}>
      {dragHandle}
      <Text variant="titleSmall" style={styles.heading}>Interval {interval.position}{interval.type === 'rest' ? ' · Rest' : ''}</Text>
      <IconButton icon="content-copy" onPress={onDuplicate} disabled={duplicateDisabled} accessibilityLabel={`Duplicate interval ${interval.position}`} />
      {canDelete && <IconButton icon="close" onPress={onDelete} accessibilityLabel={`Remove interval ${interval.position}`} />}
    </View>
  );
  if (interval.type === 'work') {
    const exercise = interval.exercises[0];
    return (
      <View>
        {actions}
        <ExerciseInput grouped={grouped}
          exercise={exercise}
          onChange={onChangeExercise}
          mode="emom"
          scrollViewRef={scrollViewRef}
        />
      </View>
    );
  }

  return (
    <Card style={[styles.restCard, { backgroundColor: theme.colors.secondaryContainer }]}>
      <Card.Content>
        {actions}
        <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>Recovery for the full interval</Text>
      </Card.Content>
    </Card>
  );
};

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', paddingHorizontal: spacing.xs },
  heading: { flexGrow: 1 },
  restCard: { marginBottom: spacing.md },
});

export default EmomIntervalInput;
