import React, { useState } from 'react';
import { View } from 'react-native';
import { Button, Text, TextInput, useTheme } from 'react-native-paper';
import { useSettingsStore } from '../store/settingsStore';
import { bodyweightText, parseBodyweight } from '../utils/weight';
import { WeightUnit } from '../types';

interface ProfileActionsProps {
  value: string;
  unit: WeightUnit;
  onSaved?: () => void;
}

export function ProfileActions({ value, unit, onSaved }: ProfileActionsProps) {
  const { bodyweightKg, profileStatus, saveBodyweight, loadBodyweight } = useSettingsStore();
  const { colors } = useTheme();
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const kg = parseBodyweight(value, unit);
  const unchanged = value === bodyweightText(bodyweightKg, unit);
  const busy = saving || profileStatus === 'loading';
  const canClear = bodyweightKg !== undefined || profileStatus === 'error';

  async function save(next: number | undefined) {
    setFailed(false);
    setSaving(true);
    try {
      await saveBodyweight(next);
      onSaved?.();
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }

  return <View style={{ gap: 4 }}>
    {profileStatus === 'error' && <View>
      <Text style={{ color: colors.error }}>Could not read saved bodyweight.</Text>
      <Button onPress={loadBodyweight} disabled={busy}>Retry</Button>
    </View>}
    {value.trim() !== '' && !kg && <Text style={{ color: colors.error }}>Enter a positive weight with up to two decimal places.</Text>}
    {failed && <Text accessibilityLiveRegion="polite" style={{ color: colors.error }}>Could not update your profile. Try again.</Text>}
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
      {unchanged && bodyweightKg !== undefined
        ? <Text accessibilityLiveRegion="polite" variant="bodyMedium">Saved on this device</Text>
        : <Button mode={onSaved ? 'contained' : 'text'} disabled={!kg || busy} loading={saving}
            onPress={() => save(kg)}>Save to profile</Button>}
      {onSaved && canClear && <Button disabled={busy} onPress={() => save(undefined)}>Clear bodyweight</Button>}
    </View>
  </View>;
}

export default function AthleteProfile() {
  const { colors } = useTheme();
  const { preferredWeightUnit: unit, bodyweightKg } = useSettingsStore();
  const [draft, setDraft] = useState<string>();
  const value = draft ?? bodyweightText(bodyweightKg, unit);
  return <View style={{ gap: 10 }}>
    <Text variant="titleLarge" style={{ fontWeight: 'bold' }}>Athlete profile</Text>
    <Text variant="bodyMedium" style={{ color: colors.onSurfaceVariant }}>
      Save your bodyweight on this device to prefill percentage-based lifts. You can adjust each load before starting.
    </Text>
    <TextInput mode="outlined" label="Bodyweight (optional)" keyboardType="decimal-pad"
      value={value} onChangeText={setDraft} right={<TextInput.Affix text={unit} />} />
    <ProfileActions value={value} unit={unit} onSaved={() => setDraft(undefined)} />
  </View>;
}
