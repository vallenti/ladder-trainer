import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { HelperText, TextInput } from 'react-native-paper';
import { spacing } from '../constants/theme';
import { ExerciseMeasurement } from '../types';
import { formatDistanceNumber, MAX_DISTANCE_METERS, measurementUnit, parseAmount } from '../utils/measurement';

interface Props {
  label: string;
  measurement: ExerciseMeasurement;
  value?: number;
  onChange: (amount: number | undefined) => void;
  min?: number;
  max?: number;
}

export default function ExerciseAmountInput({ label, measurement, value, onChange, min = 1, max }: Props) {
  const unit = measurementUnit(measurement);
  const formatted = value === undefined ? '' : measurement.type === 'distance'
    ? formatDistanceNumber(value, measurement.displayUnit)
    : String(value);
  const [draft, setDraft] = useState(formatted);
  const [touched, setTouched] = useState(false);
  const published = useRef({ value, unit });

  useEffect(() => {
    if (published.current.value !== value || published.current.unit !== unit) {
      setDraft(formatted);
      setTouched(false);
      published.current = { value, unit };
    }
  }, [value, unit, formatted]);

  const upperBound = max ?? (measurement.type === 'distance' ? MAX_DISTANCE_METERS : undefined);
  const decimal = measurement.type === 'distance' && measurement.displayUnit === 'km';
  const invalid = touched && Boolean(draft.trim()) && parseAmount(draft, measurement, { min, max: upperBound }) === undefined;
  const range = upperBound === undefined ? '' : ` up to ${decimal ? formatDistanceNumber(upperBound, 'km') : upperBound}`;
  const message = decimal
    ? `Enter a ${min === 0 ? 'nonnegative' : 'positive'} distance${range} km with up to 3 decimal places.`
    : `Enter a ${min === 0 ? 'nonnegative' : 'positive'} whole number${range}.`;

  return (
    <View style={styles.container}>
      <TextInput
        mode="outlined"
        label={label}
        accessibilityLabel={unit ? `${label} in ${unit}` : label}
        value={draft}
        keyboardType={decimal ? 'decimal-pad' : 'number-pad'}
        right={unit && unit.length <= 8 ? <TextInput.Affix text={unit} /> : undefined}
        error={invalid}
        onChangeText={text => {
          setDraft(text);
          const next = parseAmount(text, measurement, { min, max: upperBound });
          published.current = { value: next, unit };
          onChange(next);
        }}
        onBlur={() => {
          setTouched(true);
          if (value !== undefined) setDraft(formatted);
        }}
      />
      {invalid && <HelperText type="error" accessibilityLiveRegion="polite">{message}</HelperText>}
    </View>
  );
}

const styles = StyleSheet.create({ container: { alignSelf: 'stretch' } });
