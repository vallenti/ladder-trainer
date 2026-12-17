import React, { useState, useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import { Text, Button, useTheme } from 'react-native-paper';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { useActiveWorkoutStore } from '../../store/activeWorkoutStore';
import { useWorkoutStore } from '../../store/workoutStore';
import { playShortBeep, playLongBeep } from '../../utils/soundUtils';
import * as Haptics from 'expo-haptics';

import type { RootStackParamList as RouteParams } from '../../types/navigation';

const CountdownScreen: React.FC = () => {
  const theme = useTheme();
  const navigation = useNavigation();
  const route = useRoute<RouteProp<RouteParams, 'Countdown'>>();
  const { getWorkout } = useWorkoutStore();
  const { startWorkout } = useActiveWorkoutStore();
  const [countdown, setCountdown] = useState(5);

  const original = getWorkout(route.params.workoutId);
  const template = React.useMemo(() => original && route.params.prepared
    ? { ...route.params.prepared, createdAt: original.createdAt } : original, [original, route.params.prepared]);
  const { isMuted } = useActiveWorkoutStore();

  useEffect(() => {
    if (countdown === 0) {
      if (template) {
        if (template.ladderType === 'emom') {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
        }
        startWorkout(template);
        // @ts-ignore
        navigation.replace('ActiveWorkout', { workoutId: route.params.workoutId });
      }
      return;
    }

    // Play beeps at 3, 2, 1
    if (!isMuted && template?.ladderType !== 'emom') {
      if (countdown === 3 || countdown === 2) {
        playShortBeep();
      } else if (countdown === 1) {
        playLongBeep();
      }
    }

    const timer = setTimeout(() => {
      setCountdown(countdown - 1);
    }, 1000);

    return () => clearTimeout(timer);
  }, [countdown, template, isMuted]);

  if (!template) {
    return (
      <View style={styles.container}>
        <Text>Workout not found</Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.primary }]}>
      <Text variant="headlineLarge" style={[styles.workoutName, { color: '#FFFFFF' }]}>
        {template.name}
      </Text>
      <Text variant="displayLarge" style={[styles.countdown, { color: '#FFFFFF' }]}>
        {countdown}
      </Text>
      <Text variant="titleMedium" style={[styles.subtitle, { color: '#FFFFFF' }]}>
        Get Ready!
      </Text>
      {template.ladderType !== 'amrap' && (
        <Text variant="bodyLarge" style={[styles.info, { color: '#FFFFFF' }]}>
          {template.maxRounds} {template.ladderType === 'emom' ? 'intervals' : 'rounds'}
        </Text>
      )}
      {template.restPeriodSeconds > 0 && (
        <Text variant="bodyMedium" style={[styles.info, { color: '#FFFFFF' }]}>
          {template.restPeriodSeconds}s rest between rounds
        </Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  workoutName: {
    marginBottom: 40,
    textAlign: 'center',
  },
  countdown: {
    fontSize: 120,
    fontWeight: 'bold',
    lineHeight: 140,
    textAlignVertical: 'center',
  },
  subtitle: {
    marginTop: 20,
  },
  info: {
    opacity: 0.8,
    marginTop: 10,
  },
});

export default CountdownScreen;
