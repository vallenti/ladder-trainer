import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text, TouchableRipple, useTheme } from 'react-native-paper';
import { DistanceUnit } from '../types';

const units = [
  { value: 'm', label: 'Meters' },
  { value: 'km', label: 'Kilometers' },
] as const;

export default function DistanceUnitControl({ value, onChange }: {
  value: DistanceUnit;
  onChange: (value: DistanceUnit) => void;
}) {
  const { colors } = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Distance unit" style={[styles.group, { borderColor: colors.outline }]}>
      {units.map((unit, index) => {
        const selected = unit.value === value;
        return (
          <TouchableRipple
            key={unit.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            accessibilityLabel={unit.label}
            onPress={() => onChange(unit.value)}
            style={[
              styles.segment,
              index > 0 && { borderLeftWidth: StyleSheet.hairlineWidth, borderColor: colors.outline },
              selected && { backgroundColor: colors.secondaryContainer },
            ]}
          >
            <Text variant="labelLarge" style={{ color: selected ? colors.onSecondaryContainer : colors.onSurface }}>
              {unit.value}
            </Text>
          </TouchableRipple>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { flexDirection: 'row', borderWidth: 1, borderRadius: 24, overflow: 'hidden' },
  segment: { flex: 1, minWidth: 0, minHeight: 44, paddingVertical: 8, justifyContent: 'center', alignItems: 'center' },
});
