import React, { useState } from 'react';
import { Keyboard, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Button, RadioButton, Text, useTheme } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DistanceUnit, ExerciseMeasurement } from '../types';
import { spacing } from '../constants/theme';
import { measurementNames } from '../utils/measurement';

const choices: ExerciseMeasurement[] = [
  { type: 'reps' },
  { type: 'distance', displayUnit: 'm' },
  { type: 'calories' },
  { type: 'seconds' },
  { type: 'custom', unit: '' },
];

export default function MeasurementPicker({ value, onChange, distanceUnit = 'm' }: {
  value: ExerciseMeasurement;
  onChange: (value: ExerciseMeasurement) => void;
  distanceUnit?: DistanceUnit;
}) {
  const [open, setOpen] = useState(false);
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const dismiss = () => setOpen(false);

  return (
    <>
      <Button
        mode="outlined"
        icon="chevron-down"
        accessibilityLabel={`Measure by ${measurementNames[value.type]}`}
        accessibilityState={{ expanded: open }}
        onPress={() => {
          Keyboard.dismiss();
          setOpen(true);
        }}
        contentStyle={styles.button}
      >
        {measurementNames[value.type]}
      </Button>
      <Modal transparent animationType="slide" visible={open} onRequestClose={dismiss}>
        <View style={styles.overlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={dismiss} accessible={false} />
          <View accessibilityViewIsModal style={[
            styles.sheet,
            { backgroundColor: theme.colors.surface, paddingBottom: spacing.md + insets.bottom },
          ]}>
            <Text variant="titleLarge" accessibilityRole="header" style={styles.title}>Measure by</Text>
            <ScrollView keyboardShouldPersistTaps="handled">
              <RadioButton.Group value={value.type} onValueChange={type => {
                const next = choices.find(choice => choice.type === type);
                if (next && next.type !== value.type) {
                  onChange(next.type === 'distance' ? { ...next, displayUnit: distanceUnit } : next);
                }
                dismiss();
              }}>
                {choices.map(choice => (
                  <RadioButton.Item key={choice.type} value={choice.type} label={measurementNames[choice.type]} />
                ))}
              </RadioButton.Group>
            </ScrollView>
            <Button onPress={dismiss} style={styles.cancel}>Cancel</Button>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 44 },
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.42)' },
  sheet: { maxHeight: '90%', borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: spacing.md },
  title: { paddingHorizontal: spacing.lg, marginBottom: spacing.sm },
  cancel: { alignSelf: 'flex-end', marginHorizontal: spacing.md },
});
