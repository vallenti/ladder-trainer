import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Button, Card, Checkbox, Chip, Text, TextInput } from 'react-native-paper';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Template } from '../types';
import { LoadSetup, loadText, relativeExercises } from '../utils/workoutSetup';

const key = '@workout_bodyweight';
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
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState(false);
  const [edited, setEdited] = useState(false);
  const hasLoads = relative.length > 0;
  useEffect(() => {
    if (!hasLoads || edited) return;
    let active = true;
    AsyncStorage.getItem(key).then(raw => {
      if (!active || !raw) return;
      const saved = JSON.parse(raw);
      if (typeof saved.bodyweight === 'string' && ['kg', 'lb'].includes(saved.unit)) {
        update({ ...setup, bodyweight: saved.bodyweight, unit: saved.unit });
        setRemember(true);
      }
    }).catch(() => setError(true));
    return () => { active = false; };
  }, [hasLoads, edited]);

  function change(next: LoadSetup, save = remember) {
    setEdited(true);
    update(next);
    if (!save && !remember) return;
    const { bodyweight, unit } = next;
    const write = save && bodyweight ? AsyncStorage.setItem(key, JSON.stringify({ bodyweight, unit })) : AsyncStorage.removeItem(key);
    write.then(() => setError(false)).catch(() => setError(true));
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
      <Text>Enter bodyweight to calculate loads or enter each load manually. Changing bodyweight or rounding resets overrides.</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <TextInput style={{ flex: 1 }} label="Bodyweight" keyboardType="decimal-pad" value={setup.bodyweight}
          onChangeText={bodyweight => change({ ...setup, bodyweight, overrides: {} })} />
        <Button onPress={() => change({ ...setup, unit: setup.unit === 'kg' ? 'lb' : 'kg', bodyweight: '', overrides: {} })}>{setup.unit}</Button>
      </View>
      <Checkbox.Item label="Remember bodyweight on this device" status={remember ? 'checked' : 'unchecked'}
        onPress={() => { change(setup, !remember); setRemember(!remember); }} />
      {error && <Text>Could not access saved bodyweight.</Text>}
      <Text>Round to nearest ({setup.unit})</Text>
      <View style={{ flexDirection: 'row', gap: 5 }}>
        {[0.01, 1, 2.5, 5].map(increment => <Chip key={increment} selected={setup.increment === increment}
          onPress={() => change({ ...setup, increment, overrides: {} })}>{increment}</Chip>)}
      </View>
      {relative.map(ex => <TextInput key={ex.position} label={ex.name + ' · ' + ex.bodyweightPercent + '% BW (' + setup.unit + ')'}
        keyboardType="decimal-pad" value={loadText(ex, setup)}
        onChangeText={value => change({ ...setup, overrides: { ...setup.overrides, [ex.position]: value } })} />)}
    </>}
  </Card.Content></Card>;
}
