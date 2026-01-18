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
import { useGoalsStore } from '@/stores/useGoalsStore';
import { useTasksStore } from '@/stores/useTasksStore';
import { useSectionsStore } from '@/stores/useSectionsStore';
import { useLocationsStore } from '@/stores/useLocationsStore';
import { DateTimePicker } from '@/components/ui/DateTimePicker';
import type { Goal, GoalStatus, TaskType, TimeOfDayPreference } from '@/types/models';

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

const STATUS_OPTIONS: { value: GoalStatus; label: string; icon: string; color: string }[] = [
  { value: 'active', label: 'Active', icon: 'play', color: '#6B8EC9' },
  { value: 'completed', label: 'Completed', icon: 'check', color: '#86BCAA' },
  { value: 'paused', label: 'Paused', icon: 'pause', color: '#E8C468' },
];

export default function GoalDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  // Form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [targetDate, setTargetDate] = useState<Date | null>(null);
  const [status, setStatus] = useState<GoalStatus>('active');
  const [hasChanges, setHasChanges] = useState(false);

  // Stores
  const { getGoalById, fetchGoalById, updateGoal, deleteGoal, archiveGoal, goalProgress, getGoalProgress } = useGoalsStore();
  const { tasksByGoal, loadTasksForGoal } = useTasksStore();
  const { sections } = useSectionsStore();

  // Local state for the goal (fetched from DB if not in memory)
  const [goal, setGoal] = useState<Goal | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const progress = goalProgress[id!];
  const tasks = tasksByGoal[id!] || [];

  // Fetch goal on mount
  useEffect(() => {
    const loadGoal = async () => {
      setIsLoading(true);
      const fetchedGoal = await fetchGoalById(id!);
      setGoal(fetchedGoal);
      setIsLoading(false);
    };
    loadGoal();
  }, [id]);

  // Load data when goal is available
  useEffect(() => {
    if (goal) {
      // Initialize form with goal data
      setTitle(goal.title);
      setDescription(goal.description || '');
      setTargetDate(goal.targetDate ? new Date(goal.targetDate) : null);
      setStatus(goal.status);

      // Load related data
      loadTasksForGoal(id!);
      getGoalProgress(id!);
    }
  }, [goal?.id]);

  // Track changes
  useEffect(() => {
    if (!goal) return;

    const changed =
      title !== goal.title ||
      description !== (goal.description || '') ||
      (targetDate?.toISOString() || null) !== goal.targetDate ||
      status !== goal.status;

    setHasChanges(changed);
  }, [title, description, targetDate, status, goal]);

  if (isLoading || !goal) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <Stack.Screen options={{ title: isLoading ? 'Loading...' : 'Not Found' }} />
        <View style={styles.loadingState}>
          <Text style={{ color: colors.secondaryText }}>
            {isLoading ? 'Loading goal...' : 'Goal not found'}
          </Text>
        </View>
      </View>
    );
  }

  const section = sections.find(s => s.id === goal.sectionId);
  const progressPercent = progress ? Math.round((progress.completed / progress.total) * 100) || 0 : 0;

  const handleSave = async () => {
    if (!title.trim()) {
      Alert.alert('Error', 'Goal title is required');
      return;
    }

    try {
      await updateGoal(id!, {
        title: title.trim(),
        description: description.trim() || null,
        targetDate: targetDate?.toISOString() || null,
        status,
      });

      setHasChanges(false);
      Alert.alert('Saved', 'Goal updated successfully');
    } catch (error) {
      Alert.alert('Error', 'Failed to update goal');
    }
  };

  const handleDelete = () => {
    Alert.alert(
      'Delete Goal',
      `Are you sure you want to permanently delete "${goal.title}"? This cannot be undone. Tasks linked to this goal will be unlinked.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteGoal(id!);
              router.back();
            } catch (error) {
              Alert.alert('Error', 'Failed to delete goal');
            }
          },
        },
      ]
    );
  };

  const handleArchive = () => {
    Alert.alert(
      'Archive Goal',
      `Move "${goal.title}" to completed? You can restore it later from the Completed section.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Archive',
          onPress: async () => {
            try {
              await archiveGoal(id!);
              router.back();
            } catch (error) {
              Alert.alert('Error', 'Failed to archive goal');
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

  const navigateToTask = (taskId: string) => {
    router.push(`/tasks/${taskId}` as any);
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: 'Edit Goal',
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

        {/* Progress Bar */}
        {progress && progress.total > 0 && (
          <View style={[styles.progressCard, { backgroundColor: colors.cardBackground }]}>
            <View style={styles.progressHeader}>
              <Text style={[styles.progressLabel, { color: colors.secondaryText }]}>Progress</Text>
              <Text style={[styles.progressValue, { color: colors.text }]}>
                {progress.completed}/{progress.total} tasks ({progressPercent}%)
              </Text>
            </View>
            <View style={[styles.progressBarBg, { backgroundColor: colors.border }]}>
              <View
                style={[
                  styles.progressBarFill,
                  {
                    backgroundColor: progressPercent === 100 ? colors.success : colors.primary,
                    width: `${progressPercent}%`,
                  },
                ]}
              />
            </View>
          </View>
        )}

        {/* Title */}
        <Text style={[styles.label, { color: colors.secondaryText }]}>Title</Text>
        <TextInput
          style={[styles.input, { backgroundColor: colors.cardBackground, color: colors.text, borderColor: colors.border }]}
          value={title}
          onChangeText={setTitle}
          placeholder="Goal title"
          placeholderTextColor={colors.placeholder}
        />

        {/* Description */}
        <Text style={[styles.label, { color: colors.secondaryText }]}>Description</Text>
        <TextInput
          style={[styles.input, styles.textArea, { backgroundColor: colors.cardBackground, color: colors.text, borderColor: colors.border }]}
          value={description}
          onChangeText={setDescription}
          placeholder="What do you want to achieve?"
          placeholderTextColor={colors.placeholder}
          multiline
        />

        {/* Target Date */}
        <Text style={[styles.label, { color: colors.secondaryText }]}>Target Date</Text>
        <DateTimePicker
          value={targetDate}
          onChange={setTargetDate}
          placeholder="No target date"
        />

        {/* Status */}
        <Text style={[styles.label, { color: colors.secondaryText }]}>Status</Text>
        <View style={styles.statusRow}>
          {STATUS_OPTIONS.map(opt => (
            <Pressable
              key={opt.value}
              style={[
                styles.statusButton,
                {
                  backgroundColor: status === opt.value ? opt.color + '20' : colors.cardBackground,
                  borderColor: status === opt.value ? opt.color : colors.border,
                },
              ]}
              onPress={() => setStatus(opt.value)}
            >
              <FontAwesome
                name={opt.icon as any}
                size={14}
                color={status === opt.value ? opt.color : colors.secondaryText}
              />
              <Text
                style={[
                  styles.statusButtonText,
                  { color: status === opt.value ? opt.color : colors.secondaryText },
                ]}
              >
                {opt.label}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* Linked Tasks */}
        <Text style={[styles.sectionTitle, { color: colors.secondaryText }]}>
          LINKED TASKS ({tasks.length})
        </Text>

        {tasks.length === 0 ? (
          <View style={[styles.emptyTasks, { backgroundColor: colors.cardBackground }]}>
            <Text style={[styles.emptyText, { color: colors.secondaryText }]}>
              No tasks linked to this goal yet
            </Text>
          </View>
        ) : (
          tasks.map(task => (
            <Pressable
              key={task.id}
              style={[styles.taskItem, { backgroundColor: colors.cardBackground }]}
              onPress={() => navigateToTask(task.id)}
            >
              <View style={styles.taskCheckbox}>
                <FontAwesome
                  name={task.status === 'done' ? 'check-circle' : 'circle-o'}
                  size={20}
                  color={task.status === 'done' ? colors.success : colors.secondaryText}
                />
              </View>
              <View style={styles.taskContent}>
                <Text
                  style={[
                    styles.taskTitle,
                    { color: colors.text },
                    task.status === 'done' && styles.taskDone,
                  ]}
                  numberOfLines={1}
                >
                  {task.title}
                </Text>
                {task.dueDate && (
                  <Text style={[styles.taskDue, { color: colors.secondaryText }]}>
                    Due: {new Date(task.dueDate).toLocaleDateString()}
                  </Text>
                )}
              </View>
              <FontAwesome name="chevron-right" size={14} color={colors.secondaryText} />
            </Pressable>
          ))
        )}

        {/* Meta Info */}
        <View style={[styles.metaCard, { backgroundColor: colors.cardBackground }]}>
          <View style={styles.metaRow}>
            <Text style={[styles.metaLabel, { color: colors.secondaryText }]}>Created</Text>
            <Text style={[styles.metaValue, { color: colors.text }]}>
              {new Date(goal.createdAt).toLocaleDateString()}
            </Text>
          </View>
          <View style={styles.metaRow}>
            <Text style={[styles.metaLabel, { color: colors.secondaryText }]}>Last Updated</Text>
            <Text style={[styles.metaValue, { color: colors.text }]}>
              {new Date(goal.updatedAt).toLocaleDateString()}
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
  progressCard: {
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.md,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  progressLabel: {
    ...typography.caption,
  },
  progressValue: {
    ...typography.caption,
    fontWeight: '600',
  },
  progressBarBg: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 4,
  },
  label: {
    ...typography.caption,
    fontWeight: '600',
    marginBottom: spacing.xs,
    marginTop: spacing.md,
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
  statusRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  statusButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    gap: spacing.xs,
  },
  statusButtonText: {
    ...typography.caption,
    fontWeight: '600',
  },
  sectionTitle: {
    ...typography.caption,
    fontWeight: '600',
    letterSpacing: 1,
    marginTop: spacing.xl,
    marginBottom: spacing.sm,
  },
  emptyTasks: {
    padding: spacing.lg,
    borderRadius: borderRadius.md,
    alignItems: 'center',
  },
  emptyText: {
    ...typography.caption,
  },
  taskItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.sm,
    gap: spacing.sm,
  },
  taskCheckbox: {
    width: 24,
  },
  taskContent: {
    flex: 1,
  },
  taskTitle: {
    ...typography.body,
  },
  taskDone: {
    textDecorationLine: 'line-through',
    opacity: 0.6,
  },
  taskDue: {
    ...typography.small,
    marginTop: 2,
  },
  metaCard: {
    marginTop: spacing.xl,
    padding: spacing.md,
    borderRadius: borderRadius.md,
    gap: spacing.sm,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  metaLabel: {
    ...typography.caption,
  },
  metaValue: {
    ...typography.caption,
    fontWeight: '500',
  },
});
