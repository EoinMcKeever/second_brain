import React, { useEffect, useState } from 'react';
import {
  StyleSheet,
  ScrollView,
  Pressable,
  Alert,
  TextInput,
} from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { View, Text } from '@/components/Themed';
import Colors from '@/constants/Colors';
import { spacing, borderRadius, typography } from '@/constants/Theme';
import { useColorScheme } from '@/components/useColorScheme';
import { useTasksStore } from '@/stores/useTasksStore';
import { useSectionsStore } from '@/stores/useSectionsStore';
import { useGoalsStore } from '@/stores/useGoalsStore';
import { useNotesStore } from '@/stores/useNotesStore';
import { useLocationsStore } from '@/stores/useLocationsStore';
import { DateTimePicker } from '@/components/ui/DateTimePicker';
import { GoalPicker } from '@/components/ui/GoalPicker';
import { DependencyPicker } from '@/components/ui/DependencyPicker';
import { TimePicker } from '@/components/ui/TimePicker';
import type { Task, Note, TaskType, FrequencyType, TimeOfDayPreference } from '@/types/models';

const PRIORITY_OPTIONS = [
  { value: 1, label: 'Highest', color: '#D97066' },
  { value: 2, label: 'High', color: '#E8C468' },
  { value: 3, label: 'Medium', color: '#6B8EC9' },
  { value: 4, label: 'Low', color: '#86BCAA' },
  { value: 5, label: 'Lowest', color: '#9CA3AF' },
];

const EFFORT_OPTIONS = [
  { value: 1, label: '1 - Quick', minutes: 15 },
  { value: 2, label: '2 - Easy', minutes: 30 },
  { value: 3, label: '3 - Medium', minutes: 60 },
  { value: 4, label: '4 - Hard', minutes: 120 },
  { value: 5, label: '5 - Major', minutes: 240 },
];

const TASK_TYPE_OPTIONS: { value: TaskType; label: string; icon: string; color: string }[] = [
  { value: 'general', label: 'General', icon: 'tasks', color: '#6B8EC9' },
  { value: 'non_negotiable', label: 'Non-negotiable', icon: 'exclamation-circle', color: '#D97066' },
  { value: 'exercise', label: 'Exercise', icon: 'heartbeat', color: '#E74C3C' },
  { value: 'deep_work', label: 'Deep Work', icon: 'lightbulb-o', color: '#9B59B6' },
  { value: 'shallow_work', label: 'Shallow Work', icon: 'envelope', color: '#3498DB' },
  { value: 'hobby', label: 'Hobby', icon: 'gamepad', color: '#2ECC71' },
  { value: 'social', label: 'Social', icon: 'users', color: '#F39C12' },
  { value: 'rest', label: 'Rest', icon: 'bed', color: '#1ABC9C' },
  { value: 'cleaning', label: 'Cleaning', icon: 'home', color: '#95A5A6' },
  { value: 'commute', label: 'Commute', icon: 'car', color: '#34495E' },
];

const TIME_OF_DAY_OPTIONS: { value: TimeOfDayPreference; label: string; icon: string }[] = [
  { value: 'any', label: 'Any', icon: 'clock-o' },
  { value: 'morning', label: 'Morning', icon: 'sun-o' },
  { value: 'afternoon', label: 'Afternoon', icon: 'cloud' },
  { value: 'evening', label: 'Evening', icon: 'moon-o' },
  { value: 'night', label: 'Night', icon: 'star' },
];

const FREQUENCY_OPTIONS: { value: FrequencyType; label: string }[] = [
  { value: 'once', label: 'One-time' },
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'custom', label: 'Custom days' },
];

export default function TaskDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  // Form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState<Date | null>(null);
  const [scheduledStart, setScheduledStart] = useState<Date | null>(null);
  const [priority, setPriority] = useState(3);
  const [effort, setEffort] = useState(3);
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [selectedGoalId, setSelectedGoalId] = useState<string | null>(null);
  const [selectedDependencyIds, setSelectedDependencyIds] = useState<string[]>([]);
  const [hasChanges, setHasChanges] = useState(false);

  // New scheduling form state
  const [taskType, setTaskType] = useState<TaskType>('general');
  const [locationId, setLocationId] = useState<string | null>(null);
  const [frequencyType, setFrequencyType] = useState<FrequencyType>('once');
  const [frequencyCount, setFrequencyCount] = useState(1);
  const [frequencyDays, setFrequencyDays] = useState<number[]>([]);
  const [timeOfDayPreference, setTimeOfDayPreference] = useState<TimeOfDayPreference>('any');
  const [isFlexible, setIsFlexible] = useState(true);
  const [mustStartAfter, setMustStartAfter] = useState<string | null>(null);
  const [mustEndBefore, setMustEndBefore] = useState<string | null>(null);
  const [canBeSplit, setCanBeSplit] = useState(false);
  const [minSessionMinutes, setMinSessionMinutes] = useState<number | null>(null);

  // Stores
  const { getTaskById, fetchTaskById, updateTask, deleteTask, archiveTask, loadDependencies, taskDependencies, setDependencies, tasksBySection, loadTasksForSection } = useTasksStore();
  const { sections } = useSectionsStore();
  const { goalsBySection, loadGoalsForSection } = useGoalsStore();
  const { notesByTask, loadNotesForTask, createNote } = useNotesStore();
  const { locations, loadLocations } = useLocationsStore();

  // Local state for the task (fetched from DB if not in memory)
  const [task, setTask] = useState<Task | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const sectionGoals = task ? (goalsBySection[task.sectionId] || []) : [];
  const sectionTasks = task ? (tasksBySection[task.sectionId] || []).filter(t => t.id !== id && t.status === 'todo') : [];
  const currentDependencies = taskDependencies[id!] || [];
  const linkedNotes = notesByTask[id!] || [];

  // Fetch task on mount
  useEffect(() => {
    const loadTask = async () => {
      setIsLoading(true);
      const fetchedTask = await fetchTaskById(id!);
      setTask(fetchedTask);
      setIsLoading(false);
    };
    loadTask();
  }, [id]);

  // Load data when task is available
  useEffect(() => {
    if (task) {
      // Initialize form with task data
      setTitle(task.title);
      setDescription(task.description || '');
      setDueDate(task.dueDate ? new Date(task.dueDate) : null);
      setScheduledStart(task.scheduledStart ? new Date(task.scheduledStart) : null);
      setPriority(task.priority);
      setEffort(task.effort);
      setDurationMinutes(task.durationMinutes);
      setSelectedGoalId(task.goalId);

      // Initialize scheduling fields
      setTaskType(task.taskType || 'general');
      setLocationId(task.locationId);
      setFrequencyType(task.frequencyType || 'once');
      setFrequencyCount(task.frequencyCount || 1);
      setFrequencyDays(task.frequencyDays || []);
      setTimeOfDayPreference(task.timeOfDayPreference || 'any');
      setIsFlexible(task.isFlexible ?? true);
      setMustStartAfter(task.mustStartAfter);
      setMustEndBefore(task.mustEndBefore);
      setCanBeSplit(task.canBeSplit ?? false);
      setMinSessionMinutes(task.minSessionMinutes);

      // Load related data
      loadGoalsForSection(task.sectionId);
      loadTasksForSection(task.sectionId);
      loadDependencies(id!);
      loadNotesForTask(id!);
      loadLocations();
    }
  }, [task?.id]);

  // Update dependency IDs when dependencies load
  useEffect(() => {
    if (currentDependencies.length > 0) {
      setSelectedDependencyIds(currentDependencies.map(t => t.id));
    }
  }, [currentDependencies]);

  // Track changes
  useEffect(() => {
    if (!task) return;

    const changed =
      title !== task.title ||
      description !== (task.description || '') ||
      (dueDate?.toISOString() || null) !== task.dueDate ||
      (scheduledStart?.toISOString() || null) !== task.scheduledStart ||
      priority !== task.priority ||
      effort !== task.effort ||
      durationMinutes !== task.durationMinutes ||
      selectedGoalId !== task.goalId ||
      JSON.stringify(selectedDependencyIds.sort()) !== JSON.stringify(currentDependencies.map(t => t.id).sort()) ||
      // Scheduling fields
      taskType !== (task.taskType || 'general') ||
      locationId !== task.locationId ||
      frequencyType !== (task.frequencyType || 'once') ||
      frequencyCount !== (task.frequencyCount || 1) ||
      JSON.stringify(frequencyDays.sort()) !== JSON.stringify((task.frequencyDays || []).sort()) ||
      timeOfDayPreference !== (task.timeOfDayPreference || 'any') ||
      isFlexible !== (task.isFlexible ?? true) ||
      mustStartAfter !== task.mustStartAfter ||
      mustEndBefore !== task.mustEndBefore ||
      canBeSplit !== (task.canBeSplit ?? false) ||
      minSessionMinutes !== task.minSessionMinutes;

    setHasChanges(changed);
  }, [title, description, dueDate, scheduledStart, priority, effort, durationMinutes, selectedGoalId, selectedDependencyIds, task, currentDependencies, taskType, locationId, frequencyType, frequencyCount, frequencyDays, timeOfDayPreference, isFlexible, mustStartAfter, mustEndBefore, canBeSplit, minSessionMinutes]);

  if (isLoading || !task) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <Stack.Screen options={{ title: isLoading ? 'Loading...' : 'Not Found' }} />
        <View style={styles.loadingState}>
          <Text style={{ color: colors.secondaryText }}>
            {isLoading ? 'Loading task...' : 'Task not found'}
          </Text>
        </View>
      </View>
    );
  }

  const section = sections.find(s => s.id === task.sectionId);

  const handleSave = async () => {
    if (!title.trim()) {
      Alert.alert('Error', 'Task title is required');
      return;
    }

    try {
      await updateTask(id!, {
        title: title.trim(),
        description: description.trim() || null,
        dueDate: dueDate?.toISOString() || null,
        scheduledStart: scheduledStart?.toISOString() || null,
        priority,
        effort,
        durationMinutes,
        goalId: selectedGoalId,
        // Scheduling fields
        taskType,
        locationId,
        frequencyType,
        frequencyCount,
        frequencyDays: frequencyDays.length > 0 ? frequencyDays : null,
        timeOfDayPreference,
        isFlexible,
        mustStartAfter,
        mustEndBefore,
        canBeSplit,
        minSessionMinutes,
      });

      // Update dependencies if changed
      const currentDepIds = currentDependencies.map(t => t.id).sort();
      const newDepIds = selectedDependencyIds.sort();
      if (JSON.stringify(currentDepIds) !== JSON.stringify(newDepIds)) {
        await setDependencies(id!, selectedDependencyIds);
      }

      setHasChanges(false);
      Alert.alert('Saved', 'Task updated successfully');
    } catch (error) {
      Alert.alert('Error', 'Failed to update task');
    }
  };

  const handleDelete = () => {
    Alert.alert(
      'Delete Task',
      `Are you sure you want to permanently delete "${task.title}"? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteTask(id!);
              router.back();
            } catch (error) {
              Alert.alert('Error', 'Failed to delete task');
            }
          },
        },
      ]
    );
  };

  const handleArchive = () => {
    Alert.alert(
      'Archive Task',
      `Move "${task.title}" to completed? You can restore it later from the Completed section.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Archive',
          onPress: async () => {
            try {
              await archiveTask(id!);
              router.back();
            } catch (error) {
              Alert.alert('Error', 'Failed to archive task');
            }
          },
        },
      ]
    );
  };

  const handleGoBack = () => {
    if (hasChanges) {
      Alert.alert(
        'Unsaved Changes',
        'You have unsaved changes. Do you want to save before leaving?',
        [
          { text: 'Discard', style: 'destructive', onPress: () => router.back() },
          { text: 'Cancel', style: 'cancel' },
          { text: 'Save', onPress: async () => { await handleSave(); router.back(); } },
        ]
      );
    } else {
      router.back();
    }
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: 'Edit Task',
          headerLeft: () => (
            <Pressable onPress={handleGoBack} style={{ marginLeft: spacing.sm }}>
              <FontAwesome name="chevron-left" size={20} color={colors.primary} />
            </Pressable>
          ),
          headerRight: () => (
            <View style={styles.headerRight}>
              <Pressable onPress={handleArchive} style={{ marginRight: spacing.md }}>
                <FontAwesome name="archive" size={18} color={colors.success} />
              </Pressable>
              <Pressable onPress={handleDelete} style={{ marginRight: spacing.md }}>
                <FontAwesome name="trash-o" size={20} color={colors.error} />
              </Pressable>
              <Pressable
                onPress={handleSave}
                disabled={!hasChanges}
                style={{ opacity: hasChanges ? 1 : 0.5 }}
              >
                <Text style={[styles.saveButton, { color: colors.primary }]}>Save</Text>
              </Pressable>
            </View>
          ),
        }}
      />

      <ScrollView
        style={[styles.container, { backgroundColor: colors.background }]}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {/* Section Info */}
        {section && (
          <View style={[styles.sectionBadge, { backgroundColor: section.color + '20' }]}>
            <FontAwesome name={section.icon as any || 'folder'} size={12} color={section.color || colors.primary} />
            <Text style={[styles.sectionName, { color: section.color || colors.primary }]}>
              {section.name}
            </Text>
          </View>
        )}

        {/* Title */}
        <Text style={[styles.label, { color: colors.secondaryText }]}>Title</Text>
        <TextInput
          style={[styles.input, { backgroundColor: colors.cardBackground, color: colors.text, borderColor: colors.border }]}
          value={title}
          onChangeText={setTitle}
          placeholder="Task title"
          placeholderTextColor={colors.placeholder}
        />

        {/* Description */}
        <Text style={[styles.label, { color: colors.secondaryText }]}>Description</Text>
        <TextInput
          style={[styles.input, styles.textArea, { backgroundColor: colors.cardBackground, color: colors.text, borderColor: colors.border }]}
          value={description}
          onChangeText={setDescription}
          placeholder="Add notes or details..."
          placeholderTextColor={colors.placeholder}
          multiline
        />

        {/* Due Date */}
        <Text style={[styles.label, { color: colors.secondaryText }]}>Due Date</Text>
        <DateTimePicker
          value={dueDate}
          onChange={setDueDate}
          placeholder="No due date"
        />

        {/* Scheduled Time */}
        <Text style={[styles.label, { color: colors.secondaryText }]}>Scheduled Time</Text>
        <DateTimePicker
          value={scheduledStart}
          onChange={setScheduledStart}
          placeholder="Not scheduled"
        />
        <Text style={[styles.hint, { color: colors.secondaryText }]}>
          When do you plan to work on this task? Shows on calendar.
        </Text>

        {/* Priority */}
        <Text style={[styles.label, { color: colors.secondaryText }]}>Priority</Text>
        <View style={styles.optionsRow}>
          {PRIORITY_OPTIONS.map(opt => (
            <Pressable
              key={opt.value}
              style={[
                styles.optionButton,
                {
                  backgroundColor: priority === opt.value ? opt.color + '20' : colors.cardBackground,
                  borderColor: priority === opt.value ? opt.color : colors.border,
                },
              ]}
              onPress={() => setPriority(opt.value)}
            >
              <View style={[styles.priorityDot, { backgroundColor: opt.color }]} />
              <Text
                style={[
                  styles.optionText,
                  { color: priority === opt.value ? opt.color : colors.secondaryText },
                ]}
              >
                {opt.value}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* Effort */}
        <Text style={[styles.label, { color: colors.secondaryText }]}>Effort</Text>
        <View style={styles.optionsRow}>
          {EFFORT_OPTIONS.map(opt => (
            <Pressable
              key={opt.value}
              style={[
                styles.optionButton,
                {
                  backgroundColor: effort === opt.value ? colors.primary + '20' : colors.cardBackground,
                  borderColor: effort === opt.value ? colors.primary : colors.border,
                },
              ]}
              onPress={() => {
                setEffort(opt.value);
                setDurationMinutes(opt.minutes);
              }}
            >
              <Text
                style={[
                  styles.optionText,
                  { color: effort === opt.value ? colors.primary : colors.secondaryText },
                ]}
              >
                {opt.value}
              </Text>
            </Pressable>
          ))}
        </View>
        <Text style={[styles.helperText, { color: colors.secondaryText }]}>
          Estimated time: {durationMinutes} minutes
        </Text>

        {/* Goal */}
        <Text style={[styles.label, { color: colors.secondaryText }]}>Goal</Text>
        <GoalPicker
          goals={sectionGoals}
          selectedGoalId={selectedGoalId}
          onSelectGoal={setSelectedGoalId}
          placeholder="No goal"
        />

        {/* Dependencies */}
        <Text style={[styles.label, { color: colors.secondaryText }]}>Depends On</Text>
        <DependencyPicker
          availableTasks={sectionTasks}
          selectedTaskIds={selectedDependencyIds}
          onSelectTasks={setSelectedDependencyIds}
        />

        {/* Scheduling Section */}
        <View style={[styles.sectionDivider, { borderTopColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Scheduling Options</Text>
        </View>

        {/* Task Type */}
        <Text style={[styles.label, { color: colors.secondaryText }]}>Task Type</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.typeScroll}>
          <View style={styles.typeRow}>
            {TASK_TYPE_OPTIONS.map(opt => (
              <Pressable
                key={opt.value}
                style={[
                  styles.typeButton,
                  {
                    backgroundColor: taskType === opt.value ? opt.color + '20' : colors.cardBackground,
                    borderColor: taskType === opt.value ? opt.color : colors.border,
                  },
                ]}
                onPress={() => setTaskType(opt.value)}
              >
                <FontAwesome name={opt.icon as any} size={14} color={taskType === opt.value ? opt.color : colors.secondaryText} />
                <Text style={[styles.typeButtonText, { color: taskType === opt.value ? opt.color : colors.secondaryText }]}>
                  {opt.label}
                </Text>
              </Pressable>
            ))}
          </View>
        </ScrollView>

        {/* Location */}
        <Text style={[styles.label, { color: colors.secondaryText }]}>Location</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.typeScroll}>
          <View style={styles.typeRow}>
            <Pressable
              style={[
                styles.typeButton,
                {
                  backgroundColor: locationId === null ? colors.primary + '20' : colors.cardBackground,
                  borderColor: locationId === null ? colors.primary : colors.border,
                },
              ]}
              onPress={() => setLocationId(null)}
            >
              <FontAwesome name="globe" size={14} color={locationId === null ? colors.primary : colors.secondaryText} />
              <Text style={[styles.typeButtonText, { color: locationId === null ? colors.primary : colors.secondaryText }]}>
                Any
              </Text>
            </Pressable>
            {locations.map(loc => (
              <Pressable
                key={loc.id}
                style={[
                  styles.typeButton,
                  {
                    backgroundColor: locationId === loc.id ? (loc.color || colors.primary) + '20' : colors.cardBackground,
                    borderColor: locationId === loc.id ? (loc.color || colors.primary) : colors.border,
                  },
                ]}
                onPress={() => setLocationId(loc.id)}
              >
                <FontAwesome name={(loc.icon as any) || 'map-marker'} size={14} color={locationId === loc.id ? (loc.color || colors.primary) : colors.secondaryText} />
                <Text style={[styles.typeButtonText, { color: locationId === loc.id ? (loc.color || colors.primary) : colors.secondaryText }]}>
                  {loc.name}
                </Text>
              </Pressable>
            ))}
          </View>
        </ScrollView>

        {/* Time of Day Preference */}
        <Text style={[styles.label, { color: colors.secondaryText }]}>Preferred Time of Day</Text>
        <View style={styles.optionsRow}>
          {TIME_OF_DAY_OPTIONS.map(opt => (
            <Pressable
              key={opt.value}
              style={[
                styles.optionButton,
                {
                  backgroundColor: timeOfDayPreference === opt.value ? colors.primary + '20' : colors.cardBackground,
                  borderColor: timeOfDayPreference === opt.value ? colors.primary : colors.border,
                },
              ]}
              onPress={() => setTimeOfDayPreference(opt.value)}
            >
              <FontAwesome name={opt.icon as any} size={12} color={timeOfDayPreference === opt.value ? colors.primary : colors.secondaryText} />
            </Pressable>
          ))}
        </View>

        {/* Frequency */}
        <Text style={[styles.label, { color: colors.secondaryText }]}>Frequency</Text>
        <View style={styles.optionsRow}>
          {FREQUENCY_OPTIONS.map(opt => (
            <Pressable
              key={opt.value}
              style={[
                styles.optionButton,
                {
                  backgroundColor: frequencyType === opt.value ? colors.primary + '20' : colors.cardBackground,
                  borderColor: frequencyType === opt.value ? colors.primary : colors.border,
                },
              ]}
              onPress={() => {
                setFrequencyType(opt.value);
                // Clear frequency days when switching to 'once' or 'daily'
                if (opt.value === 'once' || opt.value === 'daily') {
                  setFrequencyDays([]);
                }
              }}
            >
              <Text style={[styles.optionText, { color: frequencyType === opt.value ? colors.primary : colors.secondaryText }]}>
                {opt.label}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* Days of Week (for weekly/custom frequency) */}
        {(frequencyType === 'weekly' || frequencyType === 'custom') && (
          <>
            <Text style={[styles.label, { color: colors.secondaryText }]}>Days of Week</Text>
            <View style={styles.daysRow}>
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day, index) => (
                <Pressable
                  key={day}
                  style={[
                    styles.dayButton,
                    {
                      backgroundColor: frequencyDays.includes(index) ? colors.primary + '20' : colors.cardBackground,
                      borderColor: frequencyDays.includes(index) ? colors.primary : colors.border,
                    },
                  ]}
                  onPress={() => {
                    if (frequencyDays.includes(index)) {
                      setFrequencyDays(frequencyDays.filter(d => d !== index));
                    } else {
                      setFrequencyDays([...frequencyDays, index]);
                    }
                  }}
                >
                  <Text style={[
                    styles.dayButtonText,
                    { color: frequencyDays.includes(index) ? colors.primary : colors.secondaryText }
                  ]}>
                    {day}
                  </Text>
                </Pressable>
              ))}
            </View>
            {frequencyDays.length === 0 && (
              <Text style={[styles.hint, { color: colors.warning }]}>
                Select at least one day for the recurring task
              </Text>
            )}
          </>
        )}

        {frequencyType === 'daily' && (
          <Text style={[styles.hint, { color: colors.secondaryText }]}>
            This task will appear every day in your todo list
          </Text>
        )}

        {/* Time Constraints */}
        <Text style={[styles.label, { color: colors.secondaryText }]}>Time Constraints</Text>
        <View style={styles.timeConstraintsRow}>
          <View style={styles.timeConstraint}>
            <Text style={[styles.timeConstraintLabel, { color: colors.secondaryText }]}>Start after</Text>
            <TimePicker
              value={mustStartAfter}
              onChange={setMustStartAfter}
              placeholder="Any time"
            />
          </View>
          <View style={styles.timeConstraint}>
            <Text style={[styles.timeConstraintLabel, { color: colors.secondaryText }]}>End before</Text>
            <TimePicker
              value={mustEndBefore}
              onChange={setMustEndBefore}
              placeholder="Any time"
            />
          </View>
        </View>

        {/* Flexibility Toggle */}
        <Pressable
          style={[styles.toggleRow, { backgroundColor: colors.cardBackground }]}
          onPress={() => setIsFlexible(!isFlexible)}
        >
          <View style={styles.toggleContent}>
            <Text style={[styles.toggleLabel, { color: colors.text }]}>Flexible Scheduling</Text>
            <Text style={[styles.toggleHint, { color: colors.secondaryText }]}>
              {isFlexible ? 'Optimizer can reschedule this task' : 'Task time is fixed'}
            </Text>
          </View>
          <FontAwesome
            name={isFlexible ? 'toggle-on' : 'toggle-off'}
            size={28}
            color={isFlexible ? colors.success : colors.secondaryText}
          />
        </Pressable>

        {/* Split Toggle */}
        <Pressable
          style={[styles.toggleRow, { backgroundColor: colors.cardBackground }]}
          onPress={() => setCanBeSplit(!canBeSplit)}
        >
          <View style={styles.toggleContent}>
            <Text style={[styles.toggleLabel, { color: colors.text }]}>Can Be Split</Text>
            <Text style={[styles.toggleHint, { color: colors.secondaryText }]}>
              {canBeSplit ? 'Task can be done in multiple sessions' : 'Must be done in one session'}
            </Text>
          </View>
          <FontAwesome
            name={canBeSplit ? 'toggle-on' : 'toggle-off'}
            size={28}
            color={canBeSplit ? colors.success : colors.secondaryText}
          />
        </Pressable>

        {/* Linked Notes */}
        <Text style={[styles.label, { color: colors.secondaryText }]}>Linked Notes</Text>
        <View style={[styles.notesSection, { backgroundColor: colors.cardBackground }]}>
          {linkedNotes.length === 0 ? (
            <Text style={[styles.emptyNotesText, { color: colors.placeholder }]}>
              No notes linked to this task
            </Text>
          ) : (
            linkedNotes.map(note => (
              <Pressable
                key={note.id}
                style={[styles.noteItem, { borderBottomColor: colors.border }]}
                onPress={() => router.push(`/notes/${note.id}` as any)}
              >
                <FontAwesome name="sticky-note-o" size={14} color={colors.ideaAccent} />
                <View style={styles.noteInfo}>
                  <Text style={[styles.noteTitle, { color: colors.text }]} numberOfLines={1}>
                    {note.title}
                  </Text>
                  <Text style={[styles.noteDate, { color: colors.secondaryText }]}>
                    {new Date(note.updatedAt).toLocaleDateString()}
                  </Text>
                </View>
                <FontAwesome name="chevron-right" size={12} color={colors.secondaryText} />
              </Pressable>
            ))
          )}
          <Pressable
            style={styles.addNoteButton}
            onPress={async () => {
              try {
                const newNote = await createNote({
                  sectionId: task.sectionId,
                  taskId: id!,
                  title: 'New Note',
                  content: '',
                });
                loadNotesForTask(id!);
                router.push(`/notes/${newNote.id}` as any);
              } catch (error) {
                Alert.alert('Error', 'Failed to create note');
              }
            }}
          >
            <FontAwesome name="plus" size={12} color={colors.primary} />
            <Text style={[styles.addNoteText, { color: colors.primary }]}>Add Note</Text>
          </Pressable>
        </View>

        {/* Status Info */}
        <View style={[styles.statusCard, { backgroundColor: colors.cardBackground }]}>
          <View style={styles.statusRow}>
            <Text style={[styles.statusLabel, { color: colors.secondaryText }]}>Status</Text>
            <View style={[
              styles.statusBadge,
              { backgroundColor: task.status === 'done' ? colors.success + '20' : colors.warning + '20' }
            ]}>
              <Text style={[
                styles.statusText,
                { color: task.status === 'done' ? colors.success : colors.warning }
              ]}>
                {task.status === 'done' ? 'Completed' : 'To Do'}
              </Text>
            </View>
          </View>
          <View style={styles.statusRow}>
            <Text style={[styles.statusLabel, { color: colors.secondaryText }]}>Created</Text>
            <Text style={[styles.statusValue, { color: colors.text }]}>
              {new Date(task.createdAt).toLocaleDateString()}
            </Text>
          </View>
          <View style={styles.statusRow}>
            <Text style={[styles.statusLabel, { color: colors.secondaryText }]}>Last Updated</Text>
            <Text style={[styles.statusValue, { color: colors.text }]}>
              {new Date(task.updatedAt).toLocaleDateString()}
            </Text>
          </View>
        </View>
      </ScrollView>
    </>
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
  content: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl * 2,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  saveButton: {
    ...typography.body,
    fontWeight: '600',
  },
  sectionBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.sm,
    gap: spacing.xs,
    marginBottom: spacing.md,
  },
  sectionName: {
    ...typography.caption,
    fontWeight: '500',
  },
  label: {
    ...typography.caption,
    fontWeight: '600',
    marginBottom: spacing.xs,
    marginTop: spacing.md,
  },
  hint: {
    ...typography.caption,
    fontSize: 11,
    marginTop: spacing.xs,
    fontStyle: 'italic',
  },
  input: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    ...typography.body,
  },
  textArea: {
    height: 100,
    textAlignVertical: 'top',
  },
  optionsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  optionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    gap: spacing.xs,
  },
  optionText: {
    ...typography.caption,
    fontWeight: '600',
  },
  priorityDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  helperText: {
    ...typography.small,
    marginTop: spacing.xs,
  },
  statusCard: {
    marginTop: spacing.xl,
    padding: spacing.md,
    borderRadius: borderRadius.md,
    gap: spacing.sm,
  },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statusLabel: {
    ...typography.caption,
  },
  statusValue: {
    ...typography.caption,
    fontWeight: '500',
  },
  statusBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
  },
  statusText: {
    ...typography.caption,
    fontWeight: '600',
  },
  notesSection: {
    borderRadius: borderRadius.md,
    overflow: 'hidden',
  },
  emptyNotesText: {
    ...typography.caption,
    padding: spacing.md,
    textAlign: 'center',
  },
  noteItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    gap: spacing.sm,
    borderBottomWidth: 1,
  },
  noteInfo: {
    flex: 1,
  },
  noteTitle: {
    ...typography.body,
  },
  noteDate: {
    ...typography.caption,
    marginTop: 2,
  },
  addNoteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.md,
    gap: spacing.xs,
  },
  addNoteText: {
    ...typography.caption,
    fontWeight: '600',
  },
  // Scheduling section styles
  sectionDivider: {
    marginTop: spacing.xl,
    paddingTop: spacing.lg,
    borderTopWidth: 1,
  },
  sectionTitle: {
    ...typography.body,
    fontWeight: '700',
    marginBottom: spacing.sm,
  },
  typeScroll: {
    marginBottom: spacing.xs,
  },
  typeRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingRight: spacing.md,
  },
  typeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
    borderWidth: 1,
  },
  typeButtonText: {
    ...typography.caption,
    fontWeight: '500',
  },
  timeConstraintsRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  timeConstraint: {
    flex: 1,
  },
  timeConstraintLabel: {
    ...typography.caption,
    fontSize: 11,
    marginBottom: spacing.xs,
  },
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginTop: spacing.sm,
  },
  toggleContent: {
    flex: 1,
    marginRight: spacing.md,
  },
  toggleLabel: {
    ...typography.body,
    fontWeight: '600',
  },
  toggleHint: {
    ...typography.caption,
    marginTop: 2,
  },
  daysRow: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  dayButton: {
    flex: 1,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayButtonText: {
    ...typography.caption,
    fontWeight: '600',
    fontSize: 11,
  },
});
