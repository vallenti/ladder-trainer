import { requiresSetup } from '../../utils/workoutSetup';
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, View, FlatList, StyleSheet, TouchableOpacity } from 'react-native';
import { ActivityIndicator, Appbar, Button, Dialog, Portal, Searchbar, Text, useTheme } from 'react-native-paper';
import { useNavigation } from '@react-navigation/native';
import { useWorkoutStore } from '../../store/workoutStore';
import WorkoutCard from '../../components/WorkoutCard';
import { borderRadius, spacing } from '../../constants/theme';
import { Template } from '../../types';
import { filterWorkoutsByName } from '../../utils/workoutSearch';
import { MaterialCommunityIcons } from '@expo/vector-icons';

type TabValue = 'custom' | 'benchmark';

const WorkoutListScreen: React.FC = () => {
  const theme = useTheme();
  const navigation = useNavigation();
  const { 
    loadWorkouts, 
    isLoading, 
    restoreBenchmarks,
    getBenchmarkWorkouts,
    getCustomWorkouts 
  } = useWorkoutStore();
  
  const [activeTab, setActiveTab] = useState<TabValue>('custom');
  const [restoreDialogVisible, setRestoreDialogVisible] = useState(false);
  const [isSearchVisible, setIsSearchVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  
  const tabWorkouts = activeTab === 'custom' ? getCustomWorkouts() : getBenchmarkWorkouts();
  const displayedWorkouts = filterWorkoutsByName(tabWorkouts, searchQuery);
  const hasActiveSearch = searchQuery.trim() !== '';
  const showSearchIndicator = hasActiveSearch && !isSearchVisible;
  const showSearchLabel = showSearchIndicator ? 'Show workout search, search active' : 'Show workout search';

  const [loadFailed, setLoadFailed] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const loadLibrary = useCallback(async () => {
    setLoadFailed(false);
    try {
      await loadWorkouts();
    } catch (error) {
      console.error('Failed to load workout library:', error);
      setLoadFailed(true);
    }
  }, [loadWorkouts]);

  useEffect(() => {
    void loadLibrary();
  }, [loadLibrary]);

  const handleCreateWorkout = () => {
    // @ts-ignore - navigation types will be fixed when we add stack navigator
    navigation.navigate('CreateEditWorkout');
  };

  const handleWorkoutPress = (workoutId: string) => {
    // @ts-ignore
    navigation.navigate('WorkoutDetails', { workoutId });
  };

  const handleStartWorkout = (workout: Template) => {
    if (requiresSetup(workout)) return handleWorkoutPress(workout.id);
    // @ts-ignore
    navigation.navigate('Countdown', { workoutId: workout.id });
  };

  const handleRestoreBenchmarks = async () => {
    setRestoring(true);
    try {
      await restoreBenchmarks();
      setRestoreDialogVisible(false);
    } catch (error) {
      console.error('Failed to restore benchmarks:', error);
      Alert.alert('Could not restore benchmarks', 'Check available storage and try again.');
    } finally {
      setRestoring(false);
    }
  };

  if (loadFailed || (isLoading && !restoring)) {
    return (
      <View style={[styles.emptyContainer, { backgroundColor: theme.colors.background }]}>
        {loadFailed ? (
          <>
            <Text variant="titleMedium">Could not load the workout library.</Text>
            <Button onPress={loadLibrary}>Try again</Button>
          </>
        ) : <ActivityIndicator accessibilityLabel="Loading workouts" />}
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <Appbar.Header>
        <Appbar.Content title="Workouts" />
        <Appbar.Action
          icon={isSearchVisible ? 'chevron-up' : 'magnify'}
          accessibilityLabel={isSearchVisible ? 'Hide workout search' : showSearchLabel}
          accessibilityState={{ expanded: isSearchVisible }}
          color={showSearchIndicator ? theme.colors.onPrimaryContainer : undefined}
          style={showSearchIndicator ? { backgroundColor: theme.colors.primaryContainer } : undefined}
          onPress={() => setIsSearchVisible(visible => !visible)}
        />
        {activeTab === 'benchmark' && (
          <Appbar.Action 
            icon="restore" 
            onPress={() => setRestoreDialogVisible(true)} 
          />
        )}
        {activeTab === 'custom' && (
          <Appbar.Action icon="plus" onPress={handleCreateWorkout} />
        )}
      </Appbar.Header>
      
      {/* Tabs */}
      <View style={styles.tabContainer}>
        <TouchableOpacity 
          style={styles.tab}
          onPress={() => setActiveTab('custom')}
        >
          <MaterialCommunityIcons 
            name="dumbbell" 
            size={24} 
            color={activeTab === 'custom' ? theme.colors.primary : theme.colors.onSurfaceVariant}
          />
          <Text 
            variant="labelLarge" 
            style={[
              styles.tabLabel,
              { color: activeTab === 'custom' ? theme.colors.primary : theme.colors.onSurfaceVariant }
            ]}
          >
            My Workouts
          </Text>
          {activeTab === 'custom' && (
            <View style={[styles.tabIndicator, { backgroundColor: theme.colors.primary }]} />
          )}
        </TouchableOpacity>

        <TouchableOpacity 
          style={styles.tab}
          onPress={() => setActiveTab('benchmark')}
        >
          <MaterialCommunityIcons 
            name="trophy" 
            size={24} 
            color={activeTab === 'benchmark' ? theme.colors.primary : theme.colors.onSurfaceVariant}
          />
          <Text 
            variant="labelLarge" 
            style={[
              styles.tabLabel,
              { color: activeTab === 'benchmark' ? theme.colors.primary : theme.colors.onSurfaceVariant }
            ]}
          >
            Benchmarks
          </Text>
          {activeTab === 'benchmark' && (
            <View style={[styles.tabIndicator, { backgroundColor: theme.colors.primary }]} />
          )}
        </TouchableOpacity>
      </View>

      {isSearchVisible && (
        <View style={[styles.searchContainer, { backgroundColor: theme.colors.surface }]}>
          <Searchbar
            placeholder="Search by workout name"
            accessibilityLabel="Search by workout name"
            clearAccessibilityLabel="Clear workout search"
            autoFocus
            autoCorrect={false}
            autoCapitalize="none"
            onChangeText={setSearchQuery}
            value={searchQuery}
            style={[styles.searchBar, { backgroundColor: theme.colors.surfaceVariant }]}
            iconColor={theme.colors.onSurfaceVariant}
            inputStyle={styles.searchInput}
            elevation={0}
          />
        </View>
      )}

      <FlatList
        data={displayedWorkouts}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <WorkoutCard
            workout={item}
            onPress={() => handleWorkoutPress(item.id)}
            onStart={() => handleStartWorkout(item)}
          />
        )}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <View style={styles.emptyListContainer}>
            {isLoading ? (
              <ActivityIndicator accessibilityLabel="Loading workouts" />
            ) : hasActiveSearch ? (
              <>
                <Text accessibilityLiveRegion="polite" variant="headlineSmall" style={styles.emptyText}>
                  No workouts found
                </Text>
                <Text variant="bodyLarge" style={[styles.emptyListText, { color: theme.colors.onSurfaceVariant }]}>
                  Try a different workout name.
                </Text>
                <Button mode="text" style={styles.emptyButton} onPress={() => setSearchQuery('')}>
                  Clear search
                </Button>
              </>
            ) : activeTab === 'custom' ? (
              <>
                <Text variant="headlineSmall" style={styles.emptyText}>No workouts yet</Text>
                <Text variant="bodyLarge" style={[styles.emptyListText, { color: theme.colors.onSurfaceVariant }]}>
                  Create your first workout to get started!
                </Text>
                <Button
                  icon="plus"
                  mode="contained"
                  onPress={handleCreateWorkout}
                  buttonColor={theme.colors.primary}
                  textColor="#FFFFFF"
                  style={styles.emptyButton}
                >
                  Create Workout
                </Button>
              </>
            ) : (
              <Text variant="bodyLarge" style={[styles.emptyListText, { color: theme.colors.onSurfaceVariant }]}>
                No benchmark workouts available.
              </Text>
            )}
          </View>
        }
      />

      {/* Restore Dialog */}
      <Portal>
        <Dialog visible={restoreDialogVisible} dismissable={!restoring} onDismiss={() => setRestoreDialogVisible(false)}>
          <Dialog.Title>Restore Benchmark Workouts</Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium">
              This resets all built-in workouts, including deleted ones. Your own workouts and history are preserved.
            </Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button disabled={restoring} onPress={() => setRestoreDialogVisible(false)}>Cancel</Button>
            <Button disabled={restoring} loading={restoring} onPress={handleRestoreBenchmarks}>Restore</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  emptyText: {
    marginBottom: spacing.sm,
    textAlign: 'center',
  },
  emptySubtext: {
    textAlign: 'center',
    marginBottom: spacing.xl,
  },
  emptyButton: {
    marginTop: spacing.md,
  },
  tabContainer: {
    flexDirection: 'row',
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.md,
    gap: spacing.xs,
    position: 'relative',
  },
  tabLabel: {
    fontWeight: '600',
  },
  tabIndicator: {
    position: 'absolute',
    bottom: 0,
    left: 40,
    right: 30,
    height: 2,
  },
  searchContainer: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  searchBar: {
    borderRadius: borderRadius.md,
  },
  searchInput: {
    fontSize: 14,
  },
  listContent: {
    paddingVertical: spacing.md,
  },
  emptyListContainer: {
    padding: spacing.xl,
    alignItems: 'center',
  },
  emptyListText: {
    textAlign: 'center',
  },
});

export default WorkoutListScreen;
