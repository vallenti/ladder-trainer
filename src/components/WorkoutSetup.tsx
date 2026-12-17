import React from 'react';
import { View } from 'react-native';
import { Button, Card, Chip, Text, TextInput } from 'react-native-paper';
import { ProfileActions } from './AthleteProfile';
import { parseBodyweight, bodyweightText } from '../utils/weight';
import { Template } from '../types';
import { LoadSetup, loadText, relativeExercises } from '../utils/workoutSetup';

interface Props {
  base: Template;
  workout: Template;
  setup: LoadSetup;
  update: (next: LoadSetup) => void;
  select: (label: string) => void;
  copy: () => void;
}

export default function WorkoutSetup({ base, workout, setup, update, select, copy }: Props) {
  const relative = relativeExercises(workout);
  const hasLoads = relative.length > 0;
  function switchUnit() {
    const unit = setup.unit === 'kg' ? 'lb' : 'kg';
    const kg = setup.bodyweightKg ?? parseBodyweight(setup.bodyweight, setup.unit);
    update({ ...setup, unit, bodyweightKg: kg, bodyweight: bodyweightText(kg, unit), overrides: {} });
  }

  return <Card style={{ marginBottom: 16 }}><Card.Content style={{ gap: 10 }}>
    {base.variant && <>
      <Text variant="titleMedium">Workout variant</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {[base.variant, ...(base.variants ?? []).map(v => v.label)].map(label =>
          <Chip key={label} selected={label === workout.variant} onPress={() => select(label)}>{label}</Chip>)}
      </View>
      <Button onPress={copy}>Copy variant to my workouts</Button>
    </>}
    {workout.participation && workout.participation !== 'solo' &&
      <Text variant="titleMedium">{workout.participation === 'partner' ? 'Partner' : 'Team'} · One clock and one shared score. Manage handoffs manually.</Text>}
    {!!workout.instructions && <Text>{workout.instructions}</Text>}
    {hasLoads && <>
      <Text variant="titleMedium">Equipment setup</Text>
      <Text>Adjust your weight for this workout or enter each load manually. Changing weight, units or rounding resets overrides.</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <TextInput style={{ flex: 1 }} label="Bodyweight" keyboardType="decimal-pad" value={setup.bodyweight}
          onChangeText={bodyweight => update({ ...setup, bodyweight, bodyweightKg: undefined, overrides: {} })} />
        <Button onPress={switchUnit}>{setup.unit}</Button>
      </View>
      <ProfileActions value={setup.bodyweight} unit={setup.unit} />
      <Text>Round to nearest ({setup.unit})</Text>
      <View style={{ flexDirection: 'row', gap: 5 }}>
        {[0.01, 1, 2.5, 5].map(increment => <Chip key={increment} selected={setup.increment === increment}
          onPress={() => update({ ...setup, increment, overrides: {} })}>{increment}</Chip>)}
      </View>
      {relative.map(ex => <TextInput key={ex.position} label={ex.name + ' · ' + ex.bodyweightPercent + '% BW (' + setup.unit + ')'}
        keyboardType="decimal-pad" value={loadText(ex, setup)}
        onChangeText={value => update({ ...setup, overrides: { ...setup.overrides, [ex.position]: value } })} />)}
    </>}
  </Card.Content></Card>;
}
