import { ruleLabels } from '../utils/workoutSetup';
import React, { useRef } from 'react';
import { Keyboard, ScrollViewInstance, StyleSheet, View, ViewInstance } from 'react-native';
import { Button, IconButton, SegmentedButtons, Text, TextInput, useTheme } from 'react-native-paper';
import { Exercise, ExerciseMeasurement, LadderType } from '../types';
import { spacing } from '../constants/theme';
import { formatAmount, MAX_REPS, measurementNames, REP_MEASUREMENT } from '../utils/measurement';
import { usesSharedLadder } from '../utils/measurementMigration';
import AutocompleteExerciseInput from './AutocompleteExerciseInput';
import DistanceUnitControl from './DistanceUnitControl';
import ExerciseAmountInput from './ExerciseAmountInput';
import LoadInput from './LoadInput';
import MeasurementPicker from './MeasurementPicker';

type AmountField = 'fixedAmount' | 'amountPerRound' | 'startingAmount' | 'stepSize';
type AmountDraft = Pick<Exercise, AmountField | 'direction' | 'distanceMode' | 'measurement'>;

interface Props {
  grouped?: boolean;
  exercise: Exercise;
  mode: LadderType | 'buy-in-out';
  onChange: (exercise: Exercise) => void;
  onDelete?: () => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  dragHandle?: React.ReactNode;
  onDuplicate?: () => void;
  duplicateDisabled?: boolean;
  positionSummary?: string;
  scrollViewRef?: React.RefObject<ScrollViewInstance | null>;
}

const presets = [400, 800, 1000, 5000];

export default function ExerciseInput({
  grouped, exercise, mode, onChange, onDelete, onMoveUp, onMoveDown, dragHandle,
  onDuplicate, duplicateDisabled, positionSummary, scrollViewRef,
}: Props) {
  const theme = useTheme();
  const containerRef = useRef<ViewInstance>(null);
  const drafts = useRef<Partial<Record<ExerciseMeasurement['type'], AmountDraft>>>({});
  const { measurement } = exercise;
  const distance = measurement.type === 'distance';
  const shared = mode !== 'buy-in-out' && usesSharedLadder(mode);
  const followLadder = exercise.distanceMode === 'ladder';
  const progressive = mode === 'amrap' || mode === 'flexible';
  const direction = exercise.direction ?? (mode === 'amrap' && !exercise.stepSize ? 'constant' : 'ascending');
  const varying = progressive && direction !== 'constant';
  const amountField: AmountField = mode === 'chipper' ? 'fixedAmount' : progressive ? 'startingAmount' : 'amountPerRound';
  const title = measurement.type === 'custom' ? 'Amount' : measurementNames[measurement.type];
  const amountLabel = shared ? (followLadder ? 'Distance per ladder count' : 'Distance each round')
    : progressive && varying ? `Starting ${title.toLowerCase()}`
    : mode === 'buy-in-out' || mode === 'chipper' ? title
    : mode === 'emom' ? `${title} per interval` : `${title} per round`;

  const updateMeasurement = (next: ExerciseMeasurement, name = exercise.name, keepLoad = true) => {
    const bodyweightPercent = keepLoad ? exercise.bodyweightPercent : undefined;
    const load = keepLoad ? exercise.load : undefined;
    if (measurement.type === next.type) {
      onChange({ ...exercise, name, load, bodyweightPercent, measurement: next });
      return;
    }

    const { fixedAmount, amountPerRound, startingAmount, stepSize, distanceMode, direction: oldDirection } = exercise;
    drafts.current[measurement.type] = {
      measurement, fixedAmount, amountPerRound, startingAmount, stepSize, distanceMode, direction: oldDirection,
    };
    const previous = drafts.current[next.type];
    onChange({
      ...exercise,
      fixedAmount: undefined,
      amountPerRound: undefined,
      startingAmount: undefined,
      stepSize: varying ? undefined : progressive ? 0 : undefined,
      distanceMode: undefined,
      ...previous,
      name,
      load, bodyweightPercent,
      measurement: previous?.measurement ?? next,
    });
  };

  const scrollToName = () => {
    const scroll = scrollViewRef?.current;
    if (!scroll) return;
    setTimeout(() => {
      containerRef.current?.measureLayout(
        scroll.getInnerViewRef() ?? scroll,
        (_x, y) => scroll.scrollTo({ y: Math.max(0, y - 64), animated: true }),
        () => {},
      );
    }, 150);
  };

  return (
    <View ref={containerRef} style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.outline }]}>
      <View style={styles.header}>
        {dragHandle}
        <Text variant="titleSmall" style={styles.heading}>
          {mode === 'buy-in-out' ? 'Buy-in / buy-out exercise' : mode === 'emom' ? 'Exercise' : `Exercise ${exercise.position}`}
        </Text>
        {!dragHandle && onMoveUp && <IconButton icon="arrow-up" accessibilityLabel={`Move exercise ${exercise.position} up`} onPress={onMoveUp} />}
        {!dragHandle && onMoveDown && <IconButton icon="arrow-down" accessibilityLabel={`Move exercise ${exercise.position} down`} onPress={onMoveDown} />}
        {onDuplicate && <IconButton icon="content-copy" accessibilityLabel={`Duplicate ${exercise.name.trim() || `exercise ${exercise.position}`}`} onPress={onDuplicate} disabled={duplicateDisabled} />}
        {onDelete && <IconButton icon="close" accessibilityLabel={`Remove exercise ${exercise.position}`} onPress={onDelete} />}
      </View>
      {positionSummary && <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>{positionSummary}</Text>}
      <AutocompleteExerciseInput
        label="Exercise name"
        value={exercise.name}
        onChangeText={name => onChange({ ...exercise, name })}
        onSelectExercise={selected => updateMeasurement(
          selected.measurement ?? REP_MEASUREMENT, selected.name, selected.name === exercise.name || Boolean(selected.supportsLoad),
        )}
        onFocus={scrollToName}
      />
      <MeasurementPicker
        value={measurement}
        onChange={updateMeasurement}
        distanceUnit={drafts.current.distance?.measurement.type === 'distance'
          ? drafts.current.distance.measurement.displayUnit : 'm'}
      />
      {measurement.type === 'custom' && (
        <TextInput
          mode="outlined"
          label="Custom unit"
          value={measurement.unit}
          onChangeText={unit => onChange({ ...exercise, measurement: { type: 'custom', unit } })}
          maxLength={Math.max(32, measurement.unit.length)}
        />
      )}
      {shared && distance && (
        <View style={styles.group}>
          <Text variant="labelLarge">Distance progression</Text>
          <SegmentedButtons
            value={followLadder ? 'ladder' : 'fixed'}
            onValueChange={value => onChange({ ...exercise, distanceMode: value === 'ladder' ? 'ladder' : 'fixed' })}
            buttons={[
              { label: 'Fixed', value: 'fixed' },
              { label: 'Follow ladder', value: 'ladder' },
            ]}
          />
          {followLadder && <Text variant="bodySmall">The ladder count multiplies this distance.</Text>}
        </View>
      )}
      {progressive && (
        <View style={styles.group}>
          <Text variant="labelLarge">Progression</Text>
          <SegmentedButtons
            value={direction}
            onValueChange={value => {
              if (value !== 'constant' && value !== 'ascending' && value !== 'descending') return;
              onChange({
                ...exercise,
                direction: value,
                stepSize: value === 'constant' ? 0 : exercise.stepSize || (distance ? 100 : 1),
              });
            }}
            buttons={[
              { label: 'Fixed', value: 'constant', icon: 'minus', accessibilityLabel: 'Fixed amount' },
              { label: 'Increase', value: 'ascending', icon: 'trending-up', accessibilityLabel: 'Increase each round' },
              ...(mode === 'flexible' ? [{ label: 'Decrease', value: 'descending', icon: 'trending-down', accessibilityLabel: 'Decrease each round' }] : []),
            ]}
            density="small"
          />
        </View>
      )}
      {(!shared || distance) && (
        <View style={styles.group}>
          <ExerciseAmountInput
            key={`${measurement.type}-${amountField}`}
            label={amountLabel}
            measurement={measurement}
            value={exercise[amountField]}
            max={measurement.type === 'reps' ? MAX_REPS : undefined}
            onChange={value => onChange({ ...exercise, [amountField]: value })}
          />
          {distance && (
            <>
              <DistanceUnitControl
                value={measurement.displayUnit}
                onChange={displayUnit => onChange({ ...exercise, measurement: { type: 'distance', displayUnit } })}
              />
              <View style={styles.presets}>
                {presets.map(meters => (
                  <Button key={meters} compact mode="outlined" contentStyle={styles.presetButton} onPress={() => {
                    Keyboard.dismiss();
                    onChange({ ...exercise, [amountField]: meters });
                  }}>
                    {formatAmount({ type: 'distance', displayUnit: meters >= 1000 ? 'km' : 'm' }, meters)}
                  </Button>
                ))}
              </View>
            </>
          )}
          {varying && (
            <ExerciseAmountInput
              key={`${measurement.type}-step`}
              label={distance ? (direction === 'descending' ? 'Distance decrease' : 'Distance increase') : 'Change per round'}
              measurement={measurement}
              value={exercise.stepSize}
              max={measurement.type === 'reps' ? 50 : undefined}
              onChange={stepSize => onChange({ ...exercise, stepSize })}
            />
          )}
        </View>
      )}
      {grouped && <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {(Object.keys(ruleLabels) as Array<keyof typeof ruleLabels>).map(rule =>
          <Button key={rule} compact mode={(exercise.workRule ?? 'shared') === rule ? 'contained' : 'text'}
            onPress={() => onChange({ ...exercise, workRule: rule })}>{ruleLabels[rule]}</Button>)}
      </View>}
      <LoadInput exercise={exercise} onChange={onChange} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: spacing.md, marginBottom: spacing.md, borderRadius: 12, borderWidth: StyleSheet.hairlineWidth, gap: spacing.sm },
  header: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.xs },
  heading: { flexGrow: 1 },
  group: { gap: spacing.sm },
  presets: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  presetButton: { minHeight: 44 },
});
