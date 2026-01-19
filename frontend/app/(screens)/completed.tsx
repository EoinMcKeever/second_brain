import React, { useEffect, useState } from 'react';
import {
  StyleSheet,
  ScrollView,
  Pressable,
  Alert,
} from 'react-native';
import { Stack, router } from 'expo-router';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { View, Text } from '@/components/Themed';
import Colors from '@/constants/Colors';
import { spacing, borderRadius, typography } from '@/constants/Theme';
import { useColorScheme } from '@/components/useColorScheme';
import { useTasksStore } from '@/stores/useTasksStore';
import { useGoalsStore } from '@/stores/useGoalsStore';
import { useSectionsStore } from '@/stores/useSectionsStore';
import type { Task, Goal, Section } from '@/types/models';

type ViewMode = 'tasks' | 'goals';

export default function CompletedScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  const [viewMode, setViewMode] = useState<ViewMode>('tasks');

  const { archivedTasks, loadArchivedTasks, unarchiveTask, deleteTask } = useTasksStore();
  const { archivedGoals, loadArchivedGoals, unarchiveGoal, deleteGoal } = useGoalsStore();
  const { sections, loadSections } = useSectionsStore();

  useEffect(() => {
    loadSections();
    loadArchivedTasks();
    loadArchivedGoals();
  }, []);

  const getSectionById = (sectionId: string): Section | undefined => {
    return sections.find(s => s.id === sectionId);
  };

  // Group items by section
  const tasksBySection = archivedTasks.reduce((acc, task) => {
    const sectionId = task.sectionId;
    if (!acc[sectionId]) {
      acc[sectionId] = [];
    }
    acc[sectionId].push(task);
    return acc;
  }, {} as Record<string, Task[]>);

  const goalsBySection = archivedGoals.reduce((acc, goal) => {
    const sectionId = goal.sectionId;
    if (!acc[sectionId]) {
      acc[sectionId] = [];
    }
    acc[sectionId].push(goal);
    return acc;
  }, {} as Record<string, Goal[]>);

  const handleUnarchiveTask = (task: Task) => {
    Alert.alert(
      'Restore Task',
      `Restore "${task.title}" to active tasks?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Restore',
          onPress: async () => {
            await unarchiveTask(task.id);
          },
        },
      ]
    );
  };

  const handleDeleteTask = (task: Task) => {
    Alert.alert(
      'Delete Permanently',
      `Permanently delete "${task.title}"? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await deleteTask(task.id);
            loadArchivedTasks();
          },
        },
      ]
    );
  };

  const handleUnarchiveGoal = (goal: Goal) => {
    Alert.alert(
      'Restore Goal',
      `Restore "${goal.title}" to active goals?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Restore',
          onPress: async () => {
            await unarchiveGoal(goal.id);
          },
        },
      ]
    );
  };

  const handleDeleteGoal = (goal: Goal) => {
    Alert.alert(
      'Delete Permanently',
      `Permanently delete "${goal.title}"? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await deleteGoal(goal.id);
            loadArchivedGoals();
          },
        },
      ]
    );
  };

  const formatDate = (isoDate: string): string => {
    const date = new Date(isoDate);
    return date.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const renderTasks = () => {
    const sectionIds = Object.keys(tasksBySection);

    if (sectionIds.length === 0) {
      return (
        <View style={styles.emptyState}>
          <FontAwesome name="check-circle" size={48} color={colors.success} />
          <Text style={[styles.emptyText, { color: colors.secondaryText }]}>
            No archived tasks
          </Text>
          <Text style={[styles.emptySubtext, { color: colors.placeholder }]}>
            Completed tasks will appear here when archived
          </Text>
        </View>
      );
    }

    return sectionIds.map(sectionId => {
      const section = getSectionById(sectionId);
      const tasks = tasksBySection[sectionId];

      return (
        <View key={sectionId} style={styles.sectionGroup}>
          <View style={styles.sectionHeader}>
            <FontAwesome
              name={(section?.icon as any) || 'folder'}
              size={14}
              color={section?.color || colors.primary}
            />
            <Text style={[styles.sectionName, { color: colors.text }]}>
              {section?.name || 'Unknown Section'}
            </Text>
            <Text style={[styles.sectionCount, { color: colors.secondaryText }]}>
              {tasks.length}
            </Text>
          </View>

          {tasks.map(task => (
            <View key={task.id} style={[styles.itemCard, { backgroundColor: colors.cardBackground }]}>
              <Pressable
                style={styles.itemMain}
                onPress={() => router.push(`/tasks/${task.id}` as any)}
              >
                <FontAwesome name="check-circle" size={16} color={colors.success} />
                <View style={styles.itemInfo}>
                  <Text style={[styles.itemTitle, { color: colors.text }]} numberOfLines={1}>
                    {task.title}
                  </Text>
                  {task.archivedAt && (
                    <Text style={[styles.itemMeta, { color: colors.secondaryText }]}>
                      Archived: {formatDate(task.archivedAt)}
                    </Text>
                  )}
                </View>
              </Pressable>
              <View style={styles.itemActions}>
                <Pressable
                  style={[styles.actionButton, { backgroundColor: colors.primary + '15' }]}
                  onPress={() => handleUnarchiveTask(task)}
                  hitSlop={8}
                >
                  <FontAwesome name="undo" size={14} color={colors.primary} />
                </Pressable>
                <Pressable
                  style={[styles.actionButton, { backgroundColor: colors.error + '15' }]}
                  onPress={() => handleDeleteTask(task)}
                  hitSlop={8}
                >
                  <FontAwesome name="trash-o" size={14} color={colors.error} />
                </Pressable>
              </View>
            </View>
          ))}
        </View>
      );
    });
  };

  const renderGoals = () => {
    const sectionIds = Object.keys(goalsBySection);

    if (sectionIds.length === 0) {
      return (
        <View style={styles.emptyState}>
          <FontAwesome name="bullseye" size={48} color={colors.goalAccent} />
          <Text style={[styles.emptyText, { color: colors.secondaryText }]}>
            No archived goals
          </Text>
          <Text style={[styles.emptySubtext, { color: colors.placeholder }]}>
            Completed goals will appear here when archived
          </Text>
        </View>
      );
    }

    return sectionIds.map(sectionId => {
      const section = getSectionById(sectionId);
      const goals = goalsBySection[sectionId];

      return (
        <View key={sectionId} style={styles.sectionGroup}>
          <View style={styles.sectionHeader}>
            <FontAwesome
              name={(section?.icon as any) || 'folder'}
              size={14}
              color={section?.color || colors.primary}
            />
            <Text style={[styles.sectionName, { color: colors.text }]}>
              {section?.name || 'Unknown Section'}
            </Text>
            <Text style={[styles.sectionCount, { color: colors.secondaryText }]}>
              {goals.length}
            </Text>
          </View>

          {goals.map(goal => (
            <View key={goal.id} style={[styles.itemCard, { backgroundColor: colors.cardBackground }]}>
              <Pressable
                style={styles.itemMain}
                onPress={() => router.push(`/goals/${goal.id}` as any)}
              >
                <FontAwesome name="bullseye" size={16} color={colors.goalAccent} />
                <View style={styles.itemInfo}>
                  <Text style={[styles.itemTitle, { color: colors.text }]} numberOfLines={1}>
                    {goal.title}
                  </Text>
                  {goal.archivedAt && (
                    <Text style={[styles.itemMeta, { color: colors.secondaryText }]}>
                      Archived: {formatDate(goal.archivedAt)}
                    </Text>
                  )}
                </View>
              </Pressable>
              <View style={styles.itemActions}>
                <Pressable
                  style={[styles.actionButton, { backgroundColor: colors.primary + '15' }]}
                  onPress={() => handleUnarchiveGoal(goal)}
                  hitSlop={8}
                >
                  <FontAwesome name="undo" size={14} color={colors.primary} />
                </Pressable>
                <Pressable
                  style={[styles.actionButton, { backgroundColor: colors.error + '15' }]}
                  onPress={() => handleDeleteGoal(goal)}
                  hitSlop={8}
                >
                  <FontAwesome name="trash-o" size={14} color={colors.error} />
                </Pressable>
              </View>
            </View>
          ))}
        </View>
      );
    });
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: 'Completed',
          headerBackTitle: 'More',
        }}
      />

      <View style={[styles.container, { backgroundColor: colors.background }]}>
        {/* Toggle */}
        <View style={[styles.toggleContainer, { backgroundColor: colors.cardBackground }]}>
          <Pressable
            style={[
              styles.toggleButton,
              viewMode === 'tasks' && { backgroundColor: colors.primary },
            ]}
            onPress={() => setViewMode('tasks')}
          >
            <FontAwesome
              name="check-square-o"
              size={14}
              color={viewMode === 'tasks' ? '#fff' : colors.secondaryText}
            />
            <Text
              style={[
                styles.toggleText,
                { color: viewMode === 'tasks' ? '#fff' : colors.secondaryText },
              ]}
            >
              Tasks ({archivedTasks.length})
            </Text>
          </Pressable>
          <Pressable
            style={[
              styles.toggleButton,
              viewMode === 'goals' && { backgroundColor: colors.primary },
            ]}
            onPress={() => setViewMode('goals')}
          >
            <FontAwesome
              name="bullseye"
              size={14}
              color={viewMode === 'goals' ? '#fff' : colors.secondaryText}
            />
            <Text
              style={[
                styles.toggleText,
                { color: viewMode === 'goals' ? '#fff' : colors.secondaryText },
              ]}
            >
              Goals ({archivedGoals.length})
            </Text>
          </Pressable>
        </View>

        <ScrollView style={styles.scrollView} contentContainerStyle={styles.content}>
          {viewMode === 'tasks' ? renderTasks() : renderGoals()}
        </ScrollView>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  toggleContainer: {
    flexDirection: 'row',
    margin: spacing.md,
    borderRadius: borderRadius.md,
    padding: spacing.xs,
  },
  toggleButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.sm,
    gap: spacing.xs,
  },
  toggleText: {
    ...typography.caption,
    fontWeight: '600',
  },
  scrollView: {
    flex: 1,
  },
  content: {
    padding: spacing.md,
    paddingTop: 0,
    paddingBottom: spacing.xxl,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xxl * 2,
    gap: spacing.md,
  },
  emptyText: {
    ...typography.body,
    fontWeight: '600',
  },
  emptySubtext: {
    ...typography.caption,
    textAlign: 'center',
  },
  sectionGroup: {
    marginBottom: spacing.lg,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.sm,
    paddingLeft: spacing.xs,
  },
  sectionName: {
    ...typography.body,
    fontWeight: '600',
    flex: 1,
  },
  sectionCount: {
    ...typography.caption,
  },
  itemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.sm,
  },
  itemMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  itemInfo: {
    flex: 1,
  },
  itemTitle: {
    ...typography.body,
  },
  itemMeta: {
    ...typography.caption,
    marginTop: 2,
  },
  itemActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  actionButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
