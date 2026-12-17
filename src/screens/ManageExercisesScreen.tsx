import React, { useState, useEffect } from 'react';
import { View, FlatList, StyleSheet, TouchableOpacity } from 'react-native';
import { 
  Appbar, 
  Text, 
  useTheme, 
  Searchbar, 
  Portal, 
  Dialog, 
  TextInput, 
  Button, 
  List,
  Divider,
  IconButton,
  Chip
  ,Switch
} from 'react-native-paper';
import { useNavigation } from '@react-navigation/native';
import { useExerciseStore } from '../store/exerciseStore';
import { ExerciseCatalogItem } from '../constants/defaultExercises';
import { ExerciseMeasurement } from '../types';
import { hasMeasurementUnit, measurementUnit, REP_MEASUREMENT } from '../utils/measurement';
import MeasurementPicker from '../components/MeasurementPicker';
import DistanceUnitControl from '../components/DistanceUnitControl';
import { spacing } from '../constants/theme';

const ManageExercisesScreen: React.FC = () => {
  const theme = useTheme();
  const navigation = useNavigation();
  const { 
    exercises, 
    searchExercises, 
    addExercise, 
    updateExercise, 
    deleteExercise, 
    restoreDefaults,
    getDefaultExercises,
    getCustomExercises 
  } = useExerciseStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [filteredExercises, setFilteredExercises] = useState<ExerciseCatalogItem[]>([]);
  const [showDialog, setShowDialog] = useState(false);
  const [dialogMode, setDialogMode] = useState<'add' | 'edit'>('add');
  const [selectedExercise, setSelectedExercise] = useState<ExerciseCatalogItem | null>(null);
  const [exerciseName, setExerciseName] = useState('');
  const [measurement, setMeasurement] = useState<ExerciseMeasurement>(REP_MEASUREMENT);
  const [supportsLoad, setSupportsLoad] = useState(false);
  const [showRestoreDialog, setShowRestoreDialog] = useState(false);
  const [filterMode, setFilterMode] = useState<'all' | 'default' | 'custom'>('all');

  useEffect(() => {
    updateFilteredList();
  }, [searchQuery, exercises, filterMode]);

  const updateFilteredList = () => {
    let list = searchExercises(searchQuery);
    
    if (filterMode === 'default') {
      list = list.filter((ex: ExerciseCatalogItem) => !ex.isCustom);
    } else if (filterMode === 'custom') {
      list = list.filter((ex: ExerciseCatalogItem) => ex.isCustom);
    }
    
    setFilteredExercises(list);
  };

  const handleAddExercise = () => {
    setDialogMode('add');
    setExerciseName('');
    setMeasurement(REP_MEASUREMENT);
    setSupportsLoad(false);
    setSelectedExercise(null);
    setShowDialog(true);
  };

  const handleEditExercise = (exercise: ExerciseCatalogItem) => {
    setDialogMode('edit');
    setExerciseName(exercise.name);
    setMeasurement(exercise.measurement ?? REP_MEASUREMENT);
    setSupportsLoad(exercise.supportsLoad ?? false);
    setSelectedExercise(exercise);
    setShowDialog(true);
  };

  const handleDeleteExercise = async (exercise: ExerciseCatalogItem) => {
    try {
      await deleteExercise(exercise.id);
    } catch (error: any) {
      alert(error.message);
    }
  };

  const handleSaveExercise = async () => {
    if (!exerciseName.trim()) {
      alert('Exercise name is required');
      return;
    }

    if (!hasMeasurementUnit(measurement)) {
      alert('Enter a custom unit');
      return;
    }

    try {
      if (dialogMode === 'add') {
        await addExercise(exerciseName, measurement, supportsLoad);
      } else if (selectedExercise) {
        await updateExercise(selectedExercise.id, {
          name: exerciseName,
          measurement,
          supportsLoad,
        });
      }
      setShowDialog(false);
    } catch (error: any) {
      alert(error.message);
    }
  };

  const handleRestoreDefaults = async () => {
    await restoreDefaults();
    setShowRestoreDialog(false);
  };

  const renderExerciseItem = (exercise: ExerciseCatalogItem) => (
    <List.Item
      key={exercise.id}
      title={exercise.name}
      description={`Unit: ${measurementUnit(exercise.measurement ?? REP_MEASUREMENT)}${exercise.supportsLoad ? ' • Load enabled' : ''}`}
      left={(props) => (
        <List.Icon 
          {...props} 
          icon={exercise.isCustom ? 'star' : 'lightning-bolt'}
          color={exercise.isCustom ? theme.colors.primary : theme.colors.tertiary}
        />
      )}      right={(props) => (
        <View style={styles.actionsContainer}>
          <IconButton
            icon="pencil"
            size={20}
            onPress={() => handleEditExercise(exercise)}
          />
          <IconButton
            icon="delete"
            size={20}
            iconColor={theme.colors.error}
            onPress={() => handleDeleteExercise(exercise)}
          />
        </View>
      )}
      style={[styles.listItem, { backgroundColor: theme.colors.surface }]}
    />
  );

  const defaultCount = getDefaultExercises().length;
  const customCount = getCustomExercises().length;

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <Appbar.Header>
        <Appbar.BackAction onPress={() => navigation.goBack()} />
        <Appbar.Content title="Manage Exercises" />
        <Appbar.Action 
          icon="restore" 
          onPress={() => setShowRestoreDialog(true)}
        />
        <Appbar.Action icon="plus" onPress={handleAddExercise} />
      </Appbar.Header>

      <View style={styles.content}>
        {/* Search Bar */}
        <Searchbar
          placeholder="Search exercises..."
          onChangeText={setSearchQuery}
          value={searchQuery}
          style={[styles.searchBar, { backgroundColor: theme.colors.surface }]}
        />

        {/* Filter Chips */}
        <View style={styles.filterContainer}>
          <Chip
            selected={filterMode === 'all'}
            onPress={() => setFilterMode('all')}
            style={styles.filterChip}
            compact
          >
            All
          </Chip>
          <Chip
            selected={filterMode === 'default'}
            onPress={() => setFilterMode('default')}
            style={styles.filterChip}
            icon="lightning-bolt"
            compact
          >
            Default
          </Chip>
          <Chip
            selected={filterMode === 'custom'}
            onPress={() => setFilterMode('custom')}
            style={styles.filterChip}
            icon="star"
            compact
          >
            Custom
          </Chip>
        </View>

        {/* Exercise List */}
        <FlatList
          data={filteredExercises}
          renderItem={({ item }) => renderExerciseItem(item)}
          keyExtractor={(item) => item.id}
          style={styles.scrollView}
          contentContainerStyle={filteredExercises.length === 0 ? styles.emptyContainer : styles.listContentContainer}
          ListEmptyComponent={
            <View>
              <Text variant="bodyLarge" style={{ color: theme.colors.onSurfaceVariant }}>
                {searchQuery ? 'No exercises found' : 'No exercises yet'}
              </Text>
              {!searchQuery && filterMode === 'custom' && (
                <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant, marginTop: spacing.sm }}>
                  Add custom exercises by tapping the + button
                </Text>
              )}
            </View>
          }
        />
      </View>

      {/* Add/Edit Dialog */}
      <Portal>
        <Dialog
          visible={showDialog}
          onDismiss={() => setShowDialog(false)}
          style={{ backgroundColor: theme.colors.surface }}
        >
          <Dialog.Title>
            {dialogMode === 'add' ? 'Add Exercise' : 'Edit Exercise'}
          </Dialog.Title>
          <Dialog.Content>
            <TextInput
              label="Exercise Name"
              value={exerciseName}
              onChangeText={setExerciseName}
              mode="outlined"
              style={[styles.dialogInput, { backgroundColor: theme.colors.surface }]}
              maxLength={100}
            />
            <MeasurementPicker value={measurement} onChange={setMeasurement} />
            {measurement.type === 'distance' && (
              <View style={styles.dialogInput}>
                <DistanceUnitControl value={measurement.displayUnit} onChange={displayUnit => setMeasurement({ type: 'distance', displayUnit })} />
              </View>
            )}
            {measurement.type === 'custom' && (
              <TextInput
                mode="outlined"
                label="Custom unit"
                value={measurement.unit}
                onChangeText={unit => setMeasurement({ type: 'custom', unit })}
                maxLength={Math.max(32, measurement.unit.length)}
                style={styles.dialogInput}
              />
            )}
            <View style={styles.loadSwitchRow}>
              <Text variant="bodyMedium" style={styles.loadSwitchLabel} numberOfLines={1}>
                Allow weight to be added
              </Text>
              <Switch value={supportsLoad} onValueChange={setSupportsLoad} />
            </View>
            <Text variant="bodySmall" style={[styles.loadSwitchDescription, { color: theme.colors.onSurfaceVariant }]}>
              Enable for barbells, dumbbells, kettlebells, or a weighted vest.
            </Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setShowDialog(false)}>Cancel</Button>
            <Button onPress={handleSaveExercise}>Save</Button>
          </Dialog.Actions>
        </Dialog>

        {/* Restore Defaults Dialog */}
        <Dialog
          visible={showRestoreDialog}
          onDismiss={() => setShowRestoreDialog(false)}
          style={{ backgroundColor: theme.colors.surface }}
        >
          <Dialog.Title>Restore Default Exercises?</Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium">
              This will restore all default exercises to their original state. Your custom exercises will not be affected.
            </Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setShowRestoreDialog(false)}>Cancel</Button>
            <Button onPress={handleRestoreDefaults}>Restore</Button>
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
  content: {
    flex: 1,
    padding: spacing.md,
  },
  searchBar: {
    marginBottom: spacing.md,
  },
  filterContainer: {
    flexDirection: 'row',
    gap: spacing.xs,
    marginBottom: spacing.md,
  },
  filterChip: {
    marginRight: spacing.xs,
  },
  scrollView: {
    flex: 1,
  },
  listContentContainer: {
    paddingBottom: spacing.md,
  },
  listItem: {
    marginBottom: spacing.xs,
    borderRadius: 8,
  },
  actionsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xl * 2,
  },
  dialogInput: {
    marginBottom: spacing.md,
  },
  loadSwitchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  loadSwitchLabel: {
    flexShrink: 1,
    marginRight: spacing.sm,
  },
  loadSwitchDescription: {
    marginTop: -spacing.xs,
  },
});

export default ManageExercisesScreen;
