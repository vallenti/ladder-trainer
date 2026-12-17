import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button, Text, useTheme } from 'react-native-paper';
import { Workout } from '../types';
import { useSettingsStore } from '../store/settingsStore';
import { useWorkoutHistoryStore } from '../store/workoutHistoryStore';
import { getWorkoutInsights } from '../utils/workoutInsights';
import { fromKg } from '../utils/weight';

type Comparison = NonNullable<ReturnType<typeof getWorkoutInsights>['comparison']>;

function comparisonText({ kind, difference, sameEffort }: Comparison) {
  const change = Math.round(Math.abs(difference) * 100) / 100;
  const direction = difference > 0;
  let label = kind === 'reps' ? 'Same reps as last time' : 'Same time as last attempt';
  if (change && kind === 'reps') {
    label = change + (direction ? ' more' : ' fewer') + (change === 1 ? ' rep' : ' reps') + ' than last time';
  } else if (change) {
    label = change + ' s ' + (direction ? 'faster' : 'slower') + ' than last time';
  }
  return label + (sameEffort ? ' at the same effort rating' : '');
}

function Metric({ label, value }: { label: string; value: string }) {
  const { colors } = useTheme();
  return <View style={styles.metric}>
    <Text variant="titleLarge" style={styles.bold}>{value}</Text>
    <Text variant="bodySmall" style={{ color: colors.onSurfaceVariant }}>{label}</Text>
  </View>;
}

const ratings = [[0, 1, 2, 3, 4, 5], [6, 7, 8, 9, 10]];

function EffortRating({ workout, load }: { workout: Workout; load?: number }) {
  const { colors } = useTheme();
  const save = useWorkoutHistoryStore(s => s.saveSessionRpe);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const rating = workout.sessionRpe;

  async function submit(value?: number) {
    if (saving) return;
    setSaving(true);
    setError(false);
    try {
      await save(workout.id, value);
      setEditing(false);
    } catch {
      setError(true);
    } finally {
      setSaving(false);
    }
  }

  return <View style={{ gap: 6 }}>
    <View style={styles.row}>
      <Text variant="titleSmall" style={{ flex: 1 }}>
        {rating === undefined ? 'How hard was the whole workout?' : 'Effort  ' + rating + '/10'}
      </Text>
      <Button mode={editing ? 'text' : 'outlined'} disabled={saving}
        onPress={() => { setEditing(!editing); setError(false); }}>
        {editing ? 'Cancel' : rating === undefined ? 'Rate effort' : 'Edit'}
      </Button>
    </View>
    {editing && <>
      <Text variant="bodySmall" style={{ color: colors.onSurfaceVariant }}>0 Rest · 3 Moderate · 5 Hard · 10 Maximal</Text>
      {ratings.map(row => <View key={row[0]} style={styles.row}>
        {row.map(n => <Pressable key={n} accessibilityRole="button" accessibilityLabel={'Effort ' + n + ' of 10'}
          accessibilityState={{ selected: n === rating, disabled: saving }} disabled={saving}
          onPress={() => submit(n)}
          style={({ pressed }) => [styles.rating, {
            backgroundColor: n === rating || pressed ? colors.primaryContainer : colors.surfaceVariant,
            borderColor: n === rating ? colors.primary : 'transparent',
          }]}>
          <Text variant="titleMedium" style={{ color: n === rating ? colors.onPrimaryContainer : colors.onSurface }}>{n}</Text>
        </Pressable>)}
      </View>)}
      {rating !== undefined && <Button disabled={saving} onPress={() => submit()}>Clear rating</Button>}
      {error && <Text accessibilityLiveRegion="polite" style={{ color: colors.error }}>Could not save your rating. Try again.</Text>}
    </>}
    {load !== undefined && <Text variant="bodySmall" style={{ color: colors.onSurfaceVariant }}>
      Training load = effort × workout minutes, including rest. Use it to track your own sessions.
    </Text>}
  </View>;
}

export default function WorkoutInsights({ workout, onEnterPartial }: { workout: Workout; onEnterPartial?: () => void }) {
  const { colors } = useTheme();
  const history = useWorkoutHistoryStore(s => s.workoutHistory);
  const unit = useSettingsStore(s => s.preferredWeightUnit);
  const { reps, volumeKg, repsPerMinute, trainingLoad, comparison, provisional, amrapScore } = getWorkoutInsights(workout, history);
  if (reps === undefined && !comparison && !workout.sessionSeconds) return null;
  return <View style={[styles.panel, { backgroundColor: colors.surface, borderColor: colors.outline }]}>
    <Text variant="titleMedium" style={styles.bold}>Workout insights</Text>
    {amrapScore && <Text variant="titleMedium">
      {amrapScore.rounds} {amrapScore.rounds === 1 ? 'round' : 'rounds'}
      {amrapScore.extraReps > 0 ? ' + ' + amrapScore.extraReps + (amrapScore.extraReps === 1 ? ' rep' : ' reps') : ''}
    </Text>}
    {(reps !== undefined || trainingLoad !== undefined) && <View style={styles.metrics}>
      {reps !== undefined && <Metric label="Total reps" value={reps.toLocaleString()} />}
      {repsPerMinute !== undefined && <Metric label="Reps/min" value={repsPerMinute.toFixed(1)} />}
      {volumeKg > 0 && <Metric label="Recorded lifting volume"
        value={fromKg(volumeKg, unit).toLocaleString(undefined, { maximumFractionDigits: 2 }) + ' ' + unit} />}
      {trainingLoad !== undefined && <Metric label="Training load" value={trainingLoad.toLocaleString()} />}
    </View>}
    {provisional && <View>
      <Text variant="bodySmall">Totals exclude the unconfirmed partial round.</Text>
      {onEnterPartial && <Button onPress={onEnterPartial}>Enter partial round</Button>}
    </View>}
    {comparison && <Text variant="labelLarge" style={[styles.comparison, {
      backgroundColor: colors.primaryContainer, color: colors.onPrimaryContainer,
    }]}>{comparisonText(comparison)}</Text>}
    {!!workout.sessionSeconds && <EffortRating key={workout.id} workout={workout} load={trainingLoad} />}
  </View>;
}

const styles = StyleSheet.create({
  panel: { padding: 14, gap: 12, borderWidth: 1, borderRadius: 16, marginBottom: 16 },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  metric: { flexGrow: 1, flexBasis: '44%', gap: 2 },
  bold: { fontWeight: '700' },
  comparison: { borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10 },
  row: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  rating: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 10, borderWidth: 1 },
});
