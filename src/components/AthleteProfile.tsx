import React, { useState } from 'react';
import { View } from 'react-native';
import { Button, Chip, Text, TextInput, useTheme } from 'react-native-paper';
import { useSettingsStore, validAge, validHeight } from '../store/settingsStore';
import { bodyweightText, parseBodyweight } from '../utils/weight';
import { AthleteDetails, WeightUnit } from '../types';

interface ProfileActionsProps {
  value: string;
  unit: WeightUnit;
  details?: AthleteDetails;
  invalidDetails?: boolean;
  onSaved?: () => void;
}

export function ProfileActions({ value, unit, details, invalidDetails, onSaved }: ProfileActionsProps) {
  const { bodyweightKg, details: saved, profileStatus, saveProfile, saveBodyweight, loadBodyweight } = useSettingsStore();
  const { colors } = useTheme();
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  // Keep the original precision when editing other fields in a different weight unit.
  const weightUnchanged = value === bodyweightText(bodyweightKg, unit);
  const kg = weightUnchanged ? bodyweightKg : parseBodyweight(value, unit);
  const invalidWeight = value.trim() !== '' && !kg;
  const unchanged = weightUnchanged && (!details || (details.gender === saved.gender
    && details.heightCm === saved.heightCm && details.age === saved.age));
  const hasSaved = bodyweightKg !== undefined || (!!details && !!(saved.gender || saved.heightCm || saved.age));
  const busy = saving || profileStatus === 'loading';
  const canSave = !busy && profileStatus !== 'unavailable' && !unchanged
    && !invalidWeight && !invalidDetails && (!!details || (!!kg && profileStatus === 'ready'));

  async function save(next: number | undefined) {
    setFailed(false);
    setSaving(true);
    try {
      if (details) await saveProfile(next, details);
      else await saveBodyweight(next);
      onSaved?.();
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }

  return <View style={{ gap: 4 }}>
    {profileStatus === 'error' && <Text style={{ color: colors.error }}>
      The saved profile format is unreadable. Save a new profile in Settings to replace it.
    </Text>}
    {profileStatus === 'unavailable' && <View>
      <Text style={{ color: colors.error }}>Could not read your saved profile.</Text>
      <Button onPress={loadBodyweight} disabled={busy}>Retry</Button>
    </View>}
    {invalidWeight && <Text style={{ color: colors.error }}>Enter a positive weight with up to two decimal places.</Text>}
    {failed && <Text accessibilityLiveRegion="polite" style={{ color: colors.error }}>Could not update your profile. Try again.</Text>}
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
      {unchanged && hasSaved && !invalidDetails
        ? <Text accessibilityLiveRegion="polite" variant="bodyMedium">Saved on this device</Text>
        : <Button mode={details ? 'contained' : 'text'} disabled={!canSave} loading={saving}
            onPress={() => save(kg)}>Save to profile</Button>}
      {details && profileStatus === 'ready' && bodyweightKg !== undefined && unchanged && !invalidDetails &&
        <Button disabled={busy} onPress={() => save(undefined)}>Clear bodyweight</Button>}
    </View>
  </View>;
}

export default function AthleteProfile() {
  const { colors } = useTheme();
  const { preferredWeightUnit: unit, bodyweightKg, details } = useSettingsStore();
  const [draft, setDraft] = useState<{ weight?: string; unit?: WeightUnit; gender?: AthleteDetails['gender']; height?: string; age?: string }>({});
  // Keep the unit of a pending entry until save, even if the preferred unit changes.
  const entryUnit = draft.unit ?? unit;
  const value = draft.weight ?? bodyweightText(bodyweightKg, unit);
  const gender = 'gender' in draft ? draft.gender : details.gender;
  const height = draft.height ?? String(details.heightCm ?? '');
  const age = draft.age ?? String(details.age ?? '');
  const heightText = height.trim().replace(',', '.');
  const heightCm = heightText ? Number(heightText) : undefined;
  const years = age.trim() ? Number(age) : undefined;
  const badHeight = heightCm !== undefined && (!/^\d+(\.\d)?$/.test(heightText) || !validHeight(heightCm));
  const badAge = years !== undefined && (!/^\d+$/.test(age.trim()) || !validAge(years));
  return <View style={{ gap: 10 }}>
    <Text variant="titleLarge" style={{ fontWeight: 'bold' }}>Athlete profile</Text>
    <Text variant="bodyMedium" style={{ color: colors.onSurfaceVariant }}>
      All fields are optional and saved on this device. Only bodyweight is used to suggest lifting loads.
    </Text>
    <TextInput mode="outlined" label="Bodyweight (optional)" keyboardType="decimal-pad"
      value={value} onChangeText={weight => setDraft(prev => ({ ...prev, weight, unit: weight ? entryUnit : undefined }))}
      right={<TextInput.Affix text={entryUnit} />} />
    <Text variant="labelLarge">Gender (optional)</Text>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
      {(['Male', 'Female'] as const).map(option => (
        <Chip key={option} mode="outlined" selected={gender === option}
          accessibilityLabel={option} accessibilityHint="Tap again to clear"
          onPress={() => setDraft(prev => ({ ...prev, gender: gender === option ? undefined : option }))}>
          {option}
        </Chip>
      ))}
    </View>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
      <TextInput mode="outlined" label="Height" accessibilityLabel="Height in centimetres" keyboardType="decimal-pad"
        style={{ flexGrow: 1, flexBasis: 125 }} value={height} error={badHeight} right={<TextInput.Affix text="cm" />}
        onChangeText={height => setDraft(prev => ({ ...prev, height }))} />
      <TextInput mode="outlined" label="Age" accessibilityLabel="Age in years" keyboardType="number-pad"
        style={{ flexGrow: 1, flexBasis: 125 }} value={age} error={badAge} right={<TextInput.Affix text="years" />}
        onChangeText={age => setDraft(prev => ({ ...prev, age }))} />
    </View>
    {badHeight && <Text style={{ color: colors.error }}>Enter a height from 0.1 to 300 cm with up to one decimal place.</Text>}
    {badAge && <Text style={{ color: colors.error }}>Enter your age in whole years from 13 to 120.</Text>}
    <Text variant="bodySmall" style={{ color: colors.onSurfaceVariant }}>Tap the selected gender again to clear it. Leave other fields blank to remove them when you save.</Text>
    <ProfileActions value={value} unit={entryUnit} invalidDetails={badHeight || badAge}
      details={{ gender, heightCm, age: years }} onSaved={() => setDraft({})} />
  </View>;
}
