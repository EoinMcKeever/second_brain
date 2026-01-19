import React, { useEffect, useState } from 'react';
import { StyleSheet, ScrollView, Pressable, Modal, TextInput, Alert } from 'react-native';
import { useLocalSearchParams, router, Stack } from 'expo-router';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { View, Text } from '@/components/Themed';
import Colors from '@/constants/Colors';
import { spacing, borderRadius, typography } from '@/constants/Theme';
import { useColorScheme } from '@/components/useColorScheme';
import { useExerciseStore } from '@/stores/useExerciseStore';
import type { IntensityLevel, NewClassSchedule, NewWorkoutExercise, WorkoutExercise } from '@/types/models';

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const INTENSITY_LABELS: Record<number, string> = {
  1: 'Very Light',
  2: 'Light',
  3: 'Moderate',
  4: 'Hard',
  5: 'Very Hard',
};

export default function SessionTypeDetailScreen() {
  const { sessionTypeId } = useLocalSearchParams<{ sessionTypeId: string }>();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  const {
    sports,
    sessionTypes,
    exerciseGoals,
    classOptions,
    sessionLogs,
    getSportById,
    getSessionTypeById,
    getSessionTypeWithInheritedProps,
    getGoalForSessionType,
    getClassesForSessionType,
    getExercisesForSessionType,
    getAvailableMinimumSlots,
    updateSessionType,
    setMinimum,
    removeMinimum,
    addClassOption,
    removeClassOption,
    addExercise,
    removeExercise,
    loadWorkoutTemplate,
    logSession,
    initialize,
    loading,
  } = useExerciseStore();

  const [showGoalModal, setShowGoalModal] = useState(false);
  const [showClassModal, setShowClassModal] = useState(false);
  const [showExerciseModal, setShowExerciseModal] = useState(false);
  const [showLogModal, setShowLogModal] = useState(false);

  // Goal form (now "minimum")
  const [minPerWeek, setMinPerWeek] = useState<number>(0);

  // Class form
  const [classDayOfWeek, setClassDayOfWeek] = useState(1);
  const [classStartTime, setClassStartTime] = useState('18:00');
  const [classEndTime, setClassEndTime] = useState('19:00');
  const [className, setClassName] = useState('');

  // Exercise form
  const [exerciseName, setExerciseName] = useState('');
  const [exerciseSets, setExerciseSets] = useState('3');
  const [exerciseReps, setExerciseReps] = useState('10');
  const [exerciseWeight, setExerciseWeight] = useState('');

  // Log form
  const [logDuration, setLogDuration] = useState('60');
  const [logEffort, setLogEffort] = useState(5);
  const [logNotes, setLogNotes] = useState('');

  useEffect(() => {
    if (!sports.length) {
      initialize();
    }
  }, []);

  useEffect(() => {
    if (sessionTypeId) {
      loadWorkoutTemplate(sessionTypeId);
    }
  }, [sessionTypeId]);

  const sessionType = sessionTypeId ? getSessionTypeWithInheritedProps(sessionTypeId) : undefined;
  const sport = sessionType ? getSportById(sessionType.sportId) : undefined;
  const goal = sessionType ? getGoalForSessionType(sessionType.id) : null;
  const classes = sessionType ? getClassesForSessionType(sessionType.id) : [];
  const exercises = sessionType ? getExercisesForSessionType(sessionType.id) : [];

  useEffect(() => {
    if (sessionType) {
      setLogDuration(String(sessionType.defaultDurationMinutes));
    }
    if (goal) {
      setMinPerWeek(goal.minPerWeek);
    } else {
      setMinPerWeek(0);
    }
  }, [sessionType, goal]);

  // Calculate available minimum slots for this session type
  const availableSlots = sessionType && sport
    ? getAvailableMinimumSlots(sport.id, sessionType.id)
    : Infinity;

  // Recent sessions for this session type
  const recentSessions = sessionLogs
    .filter(log => log.sessionTypeId === sessionTypeId)
    .slice(0, 5);

  const handleSetMinimum = async () => {
    if (!sessionType) return;

    try {
      await setMinimum(sessionType.id, minPerWeek);
      setShowGoalModal(false);
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to set minimum');
    }
  };

  const handleRemoveMinimum = async () => {
    if (!sessionType) return;

    try {
      await removeMinimum(sessionType.id);
      setMinPerWeek(0);
      setShowGoalModal(false);
    } catch (error) {
      Alert.alert('Error', 'Failed to remove minimum');
    }
  };

  const handleAddClass = async () => {
    if (!sessionType) return;

    try {
      await addClassOption({
        activityId: sessionType.id,
        locationId: 'home', // Default location
        dayOfWeek: classDayOfWeek,
        startTime: classStartTime,
        endTime: classEndTime,
        className: className.trim() || null,
        instructor: null,
        isActive: true,
        validFrom: null,
        validUntil: null,
      });
      setShowClassModal(false);
      resetClassForm();
    } catch (error) {
      Alert.alert('Error', 'Failed to add class');
    }
  };

  const handleAddExercise = async () => {
    if (!sessionType || !exerciseName.trim()) return;

    try {
      await addExercise({
        activityId: sessionType.id,
        name: exerciseName.trim(),
        sortIndex: exercises.length,
        sets: parseInt(exerciseSets, 10) || null,
        reps: parseInt(exerciseReps, 10) || null,
        weight: exerciseWeight ? parseFloat(exerciseWeight) : null,
        weightUnit: exerciseWeight ? 'kg' : null,
        durationSeconds: null,
        restSeconds: null,
        intensity: null,
        notes: null,
      });
      setShowExerciseModal(false);
      resetExerciseForm();
    } catch (error) {
      Alert.alert('Error', 'Failed to add exercise');
    }
  };

  const handleLogSession = async () => {
    if (!sessionType) return;

    try {
      await logSession(
        sessionType.id,
        parseInt(logDuration, 10) || 60,
        logEffort,
        logNotes || undefined
      );
      setShowLogModal(false);
      resetLogForm();
    } catch (error) {
      Alert.alert('Error', 'Failed to log session');
    }
  };

  const handleToggleSchedulingMode = async () => {
    if (!sessionType) return;

    const newMode = sessionType.schedulingMode === 'FLEX' ? 'FIXED_OPTIONS' : 'FLEX';
    try {
      await updateSessionType(sessionType.id, { schedulingMode: newMode });
    } catch (error) {
      Alert.alert('Error', 'Failed to update scheduling mode');
    }
  };

  const resetClassForm = () => {
    setClassDayOfWeek(1);
    setClassStartTime('18:00');
    setClassEndTime('19:00');
    setClassName('');
  };

  const resetExerciseForm = () => {
    setExerciseName('');
    setExerciseSets('3');
    setExerciseReps('10');
    setExerciseWeight('');
  };

  const resetLogForm = () => {
    setLogDuration(sessionType ? String(sessionType.defaultDurationMinutes) : '60');
    setLogEffort(5);
    setLogNotes('');
  };

  if (loading || !sessionType || !sport) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <Stack.Screen options={{ title: 'Loading...', headerBackTitle: 'Back' }} />
        <View style={styles.loadingState}>
          <FontAwesome name="spinner" size={32} color={colors.secondaryText} />
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Stack.Screen
        options={{
          title: sessionType.name,
          headerBackTitle: sport.name,
        }}
      />

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.content}>
        {/* Header Info */}
        <View style={[styles.headerCard, { backgroundColor: colors.cardBackground }]}>
          <View style={styles.headerRow}>
            <View
              style={[
                styles.headerIcon,
                { backgroundColor: (sessionType.effectiveColor || colors.primary) + '20' },
              ]}
            >
              <FontAwesome
                name={(sessionType.effectiveIcon as any) || 'heartbeat'}
                size={24}
                color={sessionType.effectiveColor || colors.primary}
              />
            </View>
            <View style={styles.headerInfo}>
              <Text style={[styles.headerTitle, { color: colors.text }]}>{sessionType.name}</Text>
              <Text style={[styles.headerSubtitle, { color: colors.secondaryText }]}>
                {sport.name} • {sessionType.defaultDurationMinutes} min • {INTENSITY_LABELS[sessionType.intensityLevel]}
              </Text>
            </View>
          </View>

          <Pressable
            style={[styles.logButton, { backgroundColor: sessionType.effectiveColor || colors.primary }]}
            onPress={() => setShowLogModal(true)}
          >
            <FontAwesome name="plus" size={16} color="#fff" />
            <Text style={styles.logButtonText}>Log Session</Text>
          </Pressable>
        </View>

        {/* Scheduling Mode */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Scheduling Mode</Text>
          <View style={[styles.modeCard, { backgroundColor: colors.cardBackground }]}>
            <View style={styles.modeInfo}>
              <Text style={[styles.modeName, { color: colors.text }]}>
                {sessionType.schedulingMode === 'FLEX' ? 'Flexible' : 'Fixed Options'}
              </Text>
              <Text style={[styles.modeDesc, { color: colors.secondaryText }]}>
                {sessionType.schedulingMode === 'FLEX'
                  ? 'Schedule into any available time slot'
                  : 'Pick from predefined class times'}
              </Text>
            </View>
            <Pressable
              style={[styles.modeToggle, { backgroundColor: colors.primary + '15' }]}
              onPress={handleToggleSchedulingMode}
            >
              <Text style={[styles.modeToggleText, { color: colors.primary }]}>Change</Text>
            </Pressable>
          </View>
        </View>

        {/* Minimum Requirement */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Minimum Requirement</Text>
            <Pressable onPress={() => setShowGoalModal(true)}>
              <FontAwesome name="pencil" size={16} color={colors.primary} />
            </Pressable>
          </View>
          <View style={[styles.goalCard, { backgroundColor: colors.cardBackground }]}>
            {goal && goal.minPerWeek > 0 ? (
              <>
                <Text style={[styles.goalValue, { color: sessionType.effectiveColor || colors.primary }]}>
                  min {goal.minPerWeek}x
                </Text>
                <Text style={[styles.goalLabel, { color: colors.secondaryText }]}>per week</Text>
              </>
            ) : (
              <>
                <Text style={[styles.goalValue, { color: colors.secondaryText }]}>
                  Flexible
                </Text>
                <Text style={[styles.goalLabel, { color: colors.secondaryText }]}>no minimum set</Text>
              </>
            )}
          </View>
          {sport?.weeklyGoal !== null && (
            <Text style={[styles.sportGoalHint, { color: colors.secondaryText }]}>
              Sport goal: {sport.weeklyGoal}x/week
              {availableSlots !== Infinity && availableSlots > 0 && ` (${availableSlots} available)`}
            </Text>
          )}
        </View>

        {/* Class Timetable (for FIXED_OPTIONS) */}
        {sessionType.schedulingMode === 'FIXED_OPTIONS' && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>Class Timetable</Text>
              <Pressable onPress={() => setShowClassModal(true)}>
                <FontAwesome name="plus" size={16} color={colors.primary} />
              </Pressable>
            </View>

            {classes.length > 0 ? (
              classes.map((cls) => (
                <View
                  key={cls.id}
                  style={[styles.classCard, { backgroundColor: colors.cardBackground }]}
                >
                  <View style={styles.classInfo}>
                    <Text style={[styles.classDay, { color: colors.text }]}>
                      {DAY_NAMES[cls.dayOfWeek]}
                    </Text>
                    <Text style={[styles.classTime, { color: colors.secondaryText }]}>
                      {cls.startTime} - {cls.endTime}
                    </Text>
                    {cls.className && (
                      <Text style={[styles.className, { color: colors.secondaryText }]}>
                        {cls.className}
                      </Text>
                    )}
                  </View>
                  <Pressable
                    onPress={() => removeClassOption(cls.id)}
                    hitSlop={8}
                  >
                    <FontAwesome name="trash-o" size={16} color={colors.error} />
                  </Pressable>
                </View>
              ))
            ) : (
              <View style={styles.emptyState}>
                <Text style={[styles.emptyText, { color: colors.secondaryText }]}>
                  No class times added yet
                </Text>
              </View>
            )}
          </View>
        )}

        {/* Workout Template */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Workout Template</Text>
            <Pressable onPress={() => setShowExerciseModal(true)}>
              <FontAwesome name="plus" size={16} color={colors.primary} />
            </Pressable>
          </View>

          {exercises.length > 0 ? (
            exercises.map((exercise, index) => (
              <View
                key={exercise.id}
                style={[styles.exerciseCard, { backgroundColor: colors.cardBackground }]}
              >
                <Text style={[styles.exerciseIndex, { color: colors.secondaryText }]}>
                  {index + 1}
                </Text>
                <View style={styles.exerciseInfo}>
                  <Text style={[styles.exerciseName, { color: colors.text }]}>
                    {exercise.name}
                  </Text>
                  <Text style={[styles.exerciseDetail, { color: colors.secondaryText }]}>
                    {exercise.sets ? `${exercise.sets} sets` : ''}
                    {exercise.sets && exercise.reps ? ' × ' : ''}
                    {exercise.reps ? `${exercise.reps} reps` : ''}
                    {exercise.weight ? ` @ ${exercise.weight}${exercise.weightUnit || 'kg'}` : ''}
                  </Text>
                </View>
                <Pressable
                  onPress={() => removeExercise(exercise.id, sessionType.id)}
                  hitSlop={8}
                >
                  <FontAwesome name="trash-o" size={16} color={colors.error} />
                </Pressable>
              </View>
            ))
          ) : (
            <View style={styles.emptyState}>
              <Text style={[styles.emptyText, { color: colors.secondaryText }]}>
                No exercises added yet
              </Text>
            </View>
          )}
        </View>

        {/* Recent Sessions */}
        {recentSessions.length > 0 && (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Recent Sessions</Text>
            {recentSessions.map((log) => {
              const date = new Date(log.completedAt);
              return (
                <View
                  key={log.id}
                  style={[styles.logCard, { backgroundColor: colors.cardBackground }]}
                >
                  <Text style={[styles.logDate, { color: colors.text }]}>
                    {date.toLocaleDateString()}
                  </Text>
                  <Text style={[styles.logMeta, { color: colors.secondaryText }]}>
                    {log.durationMinutes} min • RPE {log.perceivedEffort}
                  </Text>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Minimum Modal */}
      <Modal visible={showGoalModal} transparent animationType="slide">
        <Pressable style={styles.modalOverlay} onPress={() => setShowGoalModal(false)}>
          <View style={[styles.modalContent, { backgroundColor: colors.background }]} onStartShouldSetResponder={() => true}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                {sessionType?.name} - Minimum
              </Text>
              <Pressable onPress={() => setShowGoalModal(false)} hitSlop={8}>
                <FontAwesome name="times" size={24} color={colors.secondaryText} />
              </Pressable>
            </View>

            <Text style={[styles.minimumQuestion, { color: colors.text }]}>
              Minimum times per week (optional)
            </Text>

            <View style={styles.inputGroup}>
              <View style={styles.frequencyRow}>
                {[0, 1, 2, 3, 4, 5, 6, 7].map((num) => {
                  // availableSlots already excludes current session type, so it IS the max allowed
                  // Use Math.max(0, ...) to ensure at least 0 is selectable (to remove minimums)
                  const maxAllowed = availableSlots === Infinity ? 7 : Math.max(0, availableSlots);
                  const isDisabled = num > maxAllowed;

                  return (
                    <Pressable
                      key={num}
                      style={[
                        styles.frequencyButton,
                        {
                          backgroundColor: minPerWeek === num
                            ? (sessionType?.effectiveColor || colors.primary) + '20'
                            : colors.cardBackground,
                          borderColor: minPerWeek === num
                            ? sessionType?.effectiveColor || colors.primary
                            : colors.border,
                          opacity: isDisabled ? 0.4 : 1,
                        },
                      ]}
                      onPress={() => {
                        if (isDisabled) {
                          Alert.alert(
                            'Cannot Set Minimum',
                            `Maximum available is ${maxAllowed} based on sport goal (${sport?.weeklyGoal}x/week).`
                          );
                          return;
                        }
                        setMinPerWeek(num);
                      }}
                    >
                      <Text
                        style={[
                          styles.frequencyText,
                          {
                            color: minPerWeek === num
                              ? sessionType?.effectiveColor || colors.primary
                              : colors.secondaryText,
                          },
                        ]}
                      >
                        {num}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {sport?.weeklyGoal !== null && (
              <View style={styles.minimumInfo}>
                <Text style={[styles.minimumInfoText, { color: colors.secondaryText }]}>
                  Sport goal: {sport.weeklyGoal}x/week
                </Text>
                {availableSlots !== Infinity && (
                  <Text style={[styles.minimumInfoText, { color: colors.secondaryText }]}>
                    Available: up to {availableSlots}
                  </Text>
                )}
              </View>
            )}

            <View style={styles.modalButtonRow}>
              <Pressable
                style={[styles.submitButton, { backgroundColor: sessionType?.effectiveColor || colors.primary, flex: 1 }]}
                onPress={handleSetMinimum}
              >
                <Text style={styles.submitButtonText}>Save</Text>
              </Pressable>
              {goal && goal.minPerWeek > 0 && (
                <Pressable
                  style={[styles.removeButton, { borderColor: colors.error }]}
                  onPress={handleRemoveMinimum}
                >
                  <Text style={[styles.removeButtonText, { color: colors.error }]}>Remove</Text>
                </Pressable>
              )}
            </View>
          </View>
        </Pressable>
      </Modal>

      {/* Add Class Modal */}
      <Modal visible={showClassModal} transparent animationType="slide">
        <Pressable style={styles.modalOverlay} onPress={() => setShowClassModal(false)}>
          <View style={[styles.modalContent, { backgroundColor: colors.background }]} onStartShouldSetResponder={() => true}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>Add Class Time</Text>
              <Pressable onPress={() => setShowClassModal(false)} hitSlop={8}>
                <FontAwesome name="times" size={24} color={colors.secondaryText} />
              </Pressable>
            </View>

            <View style={styles.inputGroup}>
              <Text style={[styles.inputLabel, { color: colors.secondaryText }]}>Day of Week</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={styles.dayRow}>
                  {DAY_NAMES.map((day, index) => (
                    <Pressable
                      key={index}
                      style={[
                        styles.dayButton,
                        {
                          backgroundColor: classDayOfWeek === index ? colors.primary + '20' : colors.cardBackground,
                          borderColor: classDayOfWeek === index ? colors.primary : colors.border,
                        },
                      ]}
                      onPress={() => setClassDayOfWeek(index)}
                    >
                      <Text style={[styles.dayText, { color: classDayOfWeek === index ? colors.primary : colors.secondaryText }]}>
                        {day}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </ScrollView>
            </View>

            <View style={styles.inputRow}>
              <View style={[styles.inputGroup, { flex: 1 }]}>
                <Text style={[styles.inputLabel, { color: colors.secondaryText }]}>Start Time</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: colors.cardBackground, color: colors.text, borderColor: colors.border }]}
                  value={classStartTime}
                  onChangeText={setClassStartTime}
                  placeholder="18:00"
                  placeholderTextColor={colors.placeholder}
                />
              </View>
              <View style={[styles.inputGroup, { flex: 1 }]}>
                <Text style={[styles.inputLabel, { color: colors.secondaryText }]}>End Time</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: colors.cardBackground, color: colors.text, borderColor: colors.border }]}
                  value={classEndTime}
                  onChangeText={setClassEndTime}
                  placeholder="19:00"
                  placeholderTextColor={colors.placeholder}
                />
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={[styles.inputLabel, { color: colors.secondaryText }]}>Class Name (optional)</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.cardBackground, color: colors.text, borderColor: colors.border }]}
                value={className}
                onChangeText={setClassName}
                placeholder="e.g., Beginners, Advanced"
                placeholderTextColor={colors.placeholder}
              />
            </View>

            <Pressable style={[styles.submitButton, { backgroundColor: colors.primary }]} onPress={handleAddClass}>
              <Text style={styles.submitButtonText}>Add Class</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>

      {/* Add Exercise Modal */}
      <Modal visible={showExerciseModal} transparent animationType="slide">
        <Pressable style={styles.modalOverlay} onPress={() => setShowExerciseModal(false)}>
          <View style={[styles.modalContent, { backgroundColor: colors.background }]} onStartShouldSetResponder={() => true}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>Add Exercise</Text>
              <Pressable onPress={() => setShowExerciseModal(false)} hitSlop={8}>
                <FontAwesome name="times" size={24} color={colors.secondaryText} />
              </Pressable>
            </View>

            <View style={styles.inputGroup}>
              <Text style={[styles.inputLabel, { color: colors.secondaryText }]}>Exercise Name</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.cardBackground, color: colors.text, borderColor: colors.border }]}
                value={exerciseName}
                onChangeText={setExerciseName}
                placeholder="e.g., Bench Press, Squats"
                placeholderTextColor={colors.placeholder}
              />
            </View>

            <View style={styles.inputRow}>
              <View style={[styles.inputGroup, { flex: 1 }]}>
                <Text style={[styles.inputLabel, { color: colors.secondaryText }]}>Sets</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: colors.cardBackground, color: colors.text, borderColor: colors.border }]}
                  value={exerciseSets}
                  onChangeText={setExerciseSets}
                  keyboardType="numeric"
                  placeholder="3"
                  placeholderTextColor={colors.placeholder}
                />
              </View>
              <View style={[styles.inputGroup, { flex: 1 }]}>
                <Text style={[styles.inputLabel, { color: colors.secondaryText }]}>Reps</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: colors.cardBackground, color: colors.text, borderColor: colors.border }]}
                  value={exerciseReps}
                  onChangeText={setExerciseReps}
                  keyboardType="numeric"
                  placeholder="10"
                  placeholderTextColor={colors.placeholder}
                />
              </View>
              <View style={[styles.inputGroup, { flex: 1 }]}>
                <Text style={[styles.inputLabel, { color: colors.secondaryText }]}>Weight (kg)</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: colors.cardBackground, color: colors.text, borderColor: colors.border }]}
                  value={exerciseWeight}
                  onChangeText={setExerciseWeight}
                  keyboardType="decimal-pad"
                  placeholder="0"
                  placeholderTextColor={colors.placeholder}
                />
              </View>
            </View>

            <Pressable
              style={[styles.submitButton, { backgroundColor: exerciseName.trim() ? colors.primary : colors.border }]}
              onPress={handleAddExercise}
              disabled={!exerciseName.trim()}
            >
              <Text style={styles.submitButtonText}>Add Exercise</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>

      {/* Log Session Modal */}
      <Modal visible={showLogModal} transparent animationType="slide">
        <Pressable style={styles.modalOverlay} onPress={() => setShowLogModal(false)}>
          <View style={[styles.modalContent, { backgroundColor: colors.background }]} onStartShouldSetResponder={() => true}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>Log Session</Text>
              <Pressable onPress={() => setShowLogModal(false)} hitSlop={8}>
                <FontAwesome name="times" size={24} color={colors.secondaryText} />
              </Pressable>
            </View>

            <View style={styles.inputGroup}>
              <Text style={[styles.inputLabel, { color: colors.secondaryText }]}>Duration (minutes)</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.cardBackground, color: colors.text, borderColor: colors.border }]}
                value={logDuration}
                onChangeText={setLogDuration}
                keyboardType="numeric"
                placeholder="60"
                placeholderTextColor={colors.placeholder}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={[styles.inputLabel, { color: colors.secondaryText }]}>Perceived Effort (1-10)</Text>
              <View style={styles.effortRow}>
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
                  <Pressable
                    key={num}
                    style={[
                      styles.effortButton,
                      {
                        backgroundColor: logEffort === num ? colors.primary + '20' : colors.cardBackground,
                        borderColor: logEffort === num ? colors.primary : colors.border,
                      },
                    ]}
                    onPress={() => setLogEffort(num)}
                  >
                    <Text style={[styles.effortText, { color: logEffort === num ? colors.primary : colors.secondaryText }]}>
                      {num}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={[styles.inputLabel, { color: colors.secondaryText }]}>Notes (optional)</Text>
              <TextInput
                style={[styles.notesInput, { backgroundColor: colors.cardBackground, color: colors.text, borderColor: colors.border }]}
                value={logNotes}
                onChangeText={setLogNotes}
                placeholder="How did it feel?"
                placeholderTextColor={colors.placeholder}
                multiline
              />
            </View>

            <Pressable style={[styles.submitButton, { backgroundColor: colors.primary }]} onPress={handleLogSession}>
              <Text style={styles.submitButtonText}>Log Session</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollView: {
    flex: 1,
  },
  content: {
    padding: spacing.md,
    paddingBottom: spacing.xxl,
  },
  // Header Card
  headerCard: {
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.lg,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  headerIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  headerInfo: {
    flex: 1,
  },
  headerTitle: {
    ...typography.h3,
  },
  headerSubtitle: {
    ...typography.caption,
  },
  logButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
  },
  logButtonText: {
    color: '#fff',
    ...typography.body,
    fontWeight: '600',
  },
  // Section
  section: {
    marginBottom: spacing.lg,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600' as const,
    marginBottom: spacing.sm,
  },
  // Mode Card
  modeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: borderRadius.md,
  },
  modeInfo: {
    flex: 1,
  },
  modeName: {
    ...typography.body,
    fontWeight: '600',
  },
  modeDesc: {
    ...typography.caption,
  },
  modeToggle: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
  },
  modeToggleText: {
    ...typography.caption,
    fontWeight: '600',
  },
  // Goal Card
  goalCard: {
    flexDirection: 'row',
    alignItems: 'baseline',
    padding: spacing.md,
    borderRadius: borderRadius.md,
    gap: spacing.sm,
  },
  goalValue: {
    ...typography.h2,
    fontWeight: '700',
  },
  goalLabel: {
    ...typography.body,
  },
  sportGoalHint: {
    ...typography.caption,
    marginTop: spacing.xs,
    textAlign: 'center',
  },
  // Class Card
  classCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.sm,
  },
  classInfo: {
    flex: 1,
  },
  classDay: {
    ...typography.body,
    fontWeight: '600',
  },
  classTime: {
    ...typography.caption,
  },
  className: {
    ...typography.caption,
    fontStyle: 'italic',
  },
  // Exercise Card
  exerciseCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.sm,
  },
  exerciseIndex: {
    width: 24,
    ...typography.body,
    fontWeight: '600',
  },
  exerciseInfo: {
    flex: 1,
  },
  exerciseName: {
    ...typography.body,
    fontWeight: '600',
  },
  exerciseDetail: {
    ...typography.caption,
  },
  // Log Card
  logCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.sm,
  },
  logDate: {
    ...typography.body,
    fontWeight: '600',
  },
  logMeta: {
    ...typography.caption,
  },
  // Empty State
  emptyState: {
    paddingVertical: spacing.lg,
    alignItems: 'center',
  },
  emptyText: {
    ...typography.body,
    textAlign: 'center',
  },
  // Modal
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  modalContent: {
    borderTopLeftRadius: borderRadius.lg,
    borderTopRightRadius: borderRadius.lg,
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  modalTitle: {
    ...typography.h3,
  },
  inputGroup: {
    marginBottom: spacing.md,
  },
  inputRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  inputLabel: {
    ...typography.caption,
    fontWeight: '600',
    marginBottom: spacing.xs,
  },
  input: {
    height: 48,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    ...typography.body,
  },
  notesInput: {
    height: 80,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    textAlignVertical: 'top',
    ...typography.body,
  },
  frequencyRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  frequencyButton: {
    width: 40,
    height: 40,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  frequencyText: {
    ...typography.body,
    fontWeight: '600',
  },
  dayRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  dayButton: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
    borderWidth: 1,
  },
  dayText: {
    ...typography.caption,
    fontWeight: '600',
  },
  effortRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  effortButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  effortText: {
    ...typography.caption,
    fontWeight: '600',
  },
  submitButton: {
    height: 48,
    borderRadius: borderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.md,
  },
  submitButtonText: {
    color: '#fff',
    ...typography.body,
    fontWeight: '600',
  },
  // Minimum modal styles
  minimumQuestion: {
    ...typography.body,
    marginBottom: spacing.md,
  },
  minimumInfo: {
    marginBottom: spacing.md,
    padding: spacing.sm,
    borderRadius: borderRadius.sm,
    backgroundColor: 'rgba(0,0,0,0.05)',
  },
  minimumInfoText: {
    ...typography.caption,
  },
  modalButtonRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  removeButton: {
    height: 48,
    paddingHorizontal: spacing.lg,
    borderRadius: borderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  removeButtonText: {
    ...typography.body,
    fontWeight: '600',
  },
});
