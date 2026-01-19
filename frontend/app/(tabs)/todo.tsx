import React, { useEffect, useState, useMemo } from 'react';
import { StyleSheet, ScrollView, Pressable, Alert } from 'react-native';
import { router } from 'expo-router';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { View, Text } from '@/components/Themed';
import Colors from '@/constants/Colors';
import { spacing, borderRadius, typography } from '@/constants/Theme';
import { useColorScheme } from '@/components/useColorScheme';
import { useTasksStore } from '@/stores/useTasksStore';
import { useSectionsStore } from '@/stores/useSectionsStore';
import { useGoalsStore } from '@/stores/useGoalsStore';
import type { Task, Goal, TodoFilter } from '@/types/models';

// Unified item type for the todo list
type TodoItem =
  | { type: 'task'; data: Task; dueDate: string | null }
  | { type: 'goal'; data: Goal; dueDate: string | null };

const FILTERS: { key: TodoFilter; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'overdue', label: 'Overdue' },
  { key: 'all', label: 'All' },
];

export default function TodoScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  const { filteredTasks, loadFilteredTasks, completeTask, dependencyCounts, loadDependencyCountsForTasks } = useTasksStore();
  const { sections, loadSections } = useSectionsStore();
  const { filteredGoals, loadFilteredGoals, goalProgress, loadProgressForGoals } = useGoalsStore();
  const [selectedFilter, setSelectedFilter] = useState<TodoFilter>('today');

  useEffect(() => {
    loadSections();
    loadFilteredTasks('today');
    loadFilteredGoals('today');
  }, []);

  // Load dependency counts when filtered tasks change
  useEffect(() => {
    if (filteredTasks.length > 0) {
      const taskIds = filteredTasks.map(t => t.id);
      loadDependencyCountsForTasks(taskIds);
    }
  }, [filteredTasks.length]);

  // Load goal progress when filtered goals change
  useEffect(() => {
    if (filteredGoals.length > 0) {
      const goalIds = filteredGoals.map(g => g.id);
      loadProgressForGoals(goalIds);
    }
  }, [filteredGoals.length]);

  // Combine tasks and goals into a unified sorted list
  const todoItems = useMemo((): TodoItem[] => {
    const items: TodoItem[] = [];

    // Add tasks
    filteredTasks.forEach(task => {
      items.push({
        type: 'task',
        data: task,
        dueDate: task.scheduledStart || task.dueDate,
      });
    });

    // Add goals
    filteredGoals.forEach(goal => {
      items.push({
        type: 'goal',
        data: goal,
        dueDate: goal.targetDate,
      });
    });

    // Sort tasks/goals by due date
    items.sort((a, b) => {
      if (!a.dueDate && !b.dueDate) return 0;
      if (!a.dueDate) return 1;
      if (!b.dueDate) return -1;
      const dateCompare = new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
      if (dateCompare !== 0) return dateCompare;
      // If same date, tasks come before goals
      if (a.type === 'task' && b.type === 'goal') return -1;
      if (a.type === 'goal' && b.type === 'task') return 1;
      return 0;
    });

    return items;
  }, [filteredTasks, filteredGoals, selectedFilter]);

  const handleFilterChange = (filter: TodoFilter) => {
    setSelectedFilter(filter);
    loadFilteredTasks(filter);
    loadFilteredGoals(filter);
  };

  const handleCompleteTask = async (taskId: string) => {
    const result = await completeTask(taskId);
    if (result.blocked) {
      const blockingNames = result.blockingTasks.map(t => `• ${t.title}`).join('\n');
      Alert.alert(
        'Cannot Complete',
        `This task depends on other tasks that aren't done yet:\n\n${blockingNames}`,
        [{ text: 'OK' }]
      );
    } else if (result.recurring && result.nextDate) {
      // Show feedback for recurring task
      const nextDate = new Date(result.nextDate);
      const formattedDate = nextDate.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
      Alert.alert(
        'Task Completed',
        `This recurring task will appear again on ${formattedDate}.`,
        [{ text: 'OK' }]
      );
    }
    loadFilteredTasks(selectedFilter);
  };

  const getSection = (sectionId: string) => {
    return sections.find(s => s.id === sectionId);
  };

  const getSectionColor = (sectionId: string): string => {
    const section = getSection(sectionId);
    return section?.color || colors.primary;
  };

  const formatDueDate = (dateStr: string | null): string => {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    const today = new Date();
    const isToday = date.toDateString() === today.toDateString();
    if (isToday) {
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
    return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  };

  const getPriorityColor = (priority: number): string => {
    if (priority >= 4) return colors.error;
    if (priority === 3) return colors.warning;
    return colors.secondaryText;
  };

  const renderTaskItem = (task: Task) => {
    const section = getSection(task.sectionId);
    const depInfo = dependencyCounts[task.id];
    const hasIncompleteDeps = depInfo && depInfo.incomplete > 0;

    return (
      <Pressable
        key={`task-${task.id}`}
        style={[styles.taskCard, { backgroundColor: colors.cardBackground }]}
      >
        <Pressable
          style={[
            styles.checkbox,
            { borderColor: hasIncompleteDeps ? colors.warning : colors.border },
          ]}
          onPress={() => handleCompleteTask(task.id)}
        >
          {hasIncompleteDeps ? (
            <FontAwesome name="lock" size={10} color={colors.warning} />
          ) : null}
        </Pressable>

        <Pressable style={styles.taskContent} onPress={() => router.push(`/tasks/${task.id}` as any)}>
          <View style={styles.taskHeader}>
            <View
              style={[styles.sectionDot, { backgroundColor: getSectionColor(task.sectionId) }]}
            />
            <Text
              style={[styles.taskTitle, { color: colors.text }]}
              numberOfLines={1}
            >
              {task.title}
            </Text>
            <FontAwesome name="chevron-right" size={12} color={colors.secondaryText} />
          </View>

          <View style={styles.taskInfo}>
            {section && (
              <View style={styles.sectionTag}>
                <FontAwesome
                  name={(section.icon as any) || 'folder'}
                  size={10}
                  color={section.color || colors.secondaryText}
                />
                <Text style={[styles.sectionTagText, { color: colors.secondaryText }]}>
                  {section.name}
                </Text>
              </View>
            )}
            {hasIncompleteDeps && (
              <View style={styles.dependencyTag}>
                <FontAwesome name="link" size={10} color={colors.warning} />
                <Text style={[styles.dependencyTagText, { color: colors.warning }]}>
                  Waiting on {depInfo.incomplete}
                </Text>
              </View>
            )}
            {task.frequencyType !== 'once' && (
              <View style={styles.recurringTag}>
                <FontAwesome name="refresh" size={10} color={colors.primary} />
                <Text style={[styles.recurringTagText, { color: colors.primary }]}>
                  {task.frequencyType === 'daily' ? 'Daily' : task.frequencyType === 'weekly' ? 'Weekly' : 'Custom'}
                </Text>
              </View>
            )}
          </View>

          <View style={styles.taskMeta}>
            {task.priority > 2 && (
              <View style={styles.priorityBadge}>
                <FontAwesome
                  name="flag"
                  size={10}
                  color={getPriorityColor(task.priority)}
                />
                <Text style={[styles.priorityText, { color: getPriorityColor(task.priority) }]}>
                  P{task.priority}
                </Text>
              </View>
            )}
            {formatDueDate(task.scheduledStart || task.dueDate) && (
              <Text style={[styles.taskTime, { color: colors.secondaryText }]}>
                {formatDueDate(task.scheduledStart || task.dueDate)}
              </Text>
            )}
          </View>
        </Pressable>
      </Pressable>
    );
  };

  const renderGoalItem = (goal: Goal) => {
    const section = getSection(goal.sectionId);
    const progress = goalProgress[goal.id] || { total: 0, completed: 0 };
    const progressPercent = progress.total > 0 ? (progress.completed / progress.total) * 100 : 0;

    return (
      <Pressable
        key={`goal-${goal.id}`}
        style={[styles.taskCard, { backgroundColor: colors.cardBackground }]}
        onPress={() => router.push(`/goals/${goal.id}` as any)}
      >
        <View style={[styles.goalIcon, { backgroundColor: colors.primary + '20' }]}>
          <FontAwesome name="bullseye" size={14} color={colors.primary} />
        </View>

        <View style={styles.taskContent}>
          <View style={styles.taskHeader}>
            <View
              style={[styles.sectionDot, { backgroundColor: getSectionColor(goal.sectionId) }]}
            />
            <Text
              style={[styles.taskTitle, { color: colors.text }]}
              numberOfLines={1}
            >
              {goal.title}
            </Text>
            <FontAwesome name="chevron-right" size={12} color={colors.secondaryText} />
          </View>

          <View style={styles.taskInfo}>
            {section && (
              <View style={styles.sectionTag}>
                <FontAwesome
                  name={(section.icon as any) || 'folder'}
                  size={10}
                  color={section.color || colors.secondaryText}
                />
                <Text style={[styles.sectionTagText, { color: colors.secondaryText }]}>
                  {section.name}
                </Text>
              </View>
            )}
            <View style={styles.goalBadge}>
              <FontAwesome name="bullseye" size={10} color={colors.primary} />
              <Text style={[styles.goalBadgeText, { color: colors.primary }]}>Goal</Text>
            </View>
            {progress.total > 0 && (
              <Text style={[styles.progressText, { color: colors.secondaryText }]}>
                {progress.completed}/{progress.total} tasks
              </Text>
            )}
          </View>

          <View style={styles.taskMeta}>
            {goal.targetDate && (
              <Text style={[styles.taskTime, { color: colors.secondaryText }]}>
                Target: {formatDueDate(goal.targetDate)}
              </Text>
            )}
          </View>

          {progress.total > 0 && (
            <View style={[styles.progressBar, { backgroundColor: colors.border }]}>
              <View
                style={[
                  styles.progressFill,
                  { backgroundColor: colors.primary, width: `${progressPercent}%` },
                ]}
              />
            </View>
          )}
        </View>
      </Pressable>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Filter Tabs */}
      <View style={[styles.filterRow, { backgroundColor: colors.cardBackground }]}>
        {FILTERS.map(filter => (
          <Pressable
            key={filter.key}
            style={[
              styles.filterTab,
              selectedFilter === filter.key && { backgroundColor: colors.primary + '20' },
            ]}
            onPress={() => handleFilterChange(filter.key)}
          >
            <Text style={[
              styles.filterLabel,
              { color: selectedFilter === filter.key ? colors.primary : colors.secondaryText },
            ]}>
              {filter.label}
            </Text>
          </Pressable>
        ))}
      </View>

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.content}>
        {todoItems.length === 0 ? (
          <View style={styles.emptyState}>
            <FontAwesome name="check-circle" size={48} color={colors.success} />
            <Text style={[styles.emptyText, { color: colors.secondaryText }]}>
              {selectedFilter === 'today'
                ? 'No tasks for today'
                : selectedFilter === 'overdue'
                ? 'No overdue items'
                : 'No items found'}
            </Text>
          </View>
        ) : (
          todoItems.map(item => {
            if (item.type === 'task') {
              return renderTaskItem(item.data as Task);
            } else {
              return renderGoalItem(item.data as Goal);
            }
          })
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  filterRow: {
    flexDirection: 'row',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  filterTab: {
    flex: 1,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
    alignItems: 'center',
  },
  filterLabel: {
    ...typography.caption,
    fontWeight: '600',
  },
  scrollView: {
    flex: 1,
  },
  content: {
    padding: spacing.md,
  },
  taskCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.sm,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
    marginTop: 2,
  },
  taskContent: {
    flex: 1,
  },
  taskHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  sectionDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  taskTitle: {
    ...typography.body,
    flex: 1,
  },
  taskCompleted: {
    textDecorationLine: 'line-through',
    opacity: 0.6,
  },
  taskInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    marginTop: spacing.xs,
    gap: spacing.sm,
    marginLeft: spacing.sm + 8,
  },
  sectionTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  sectionTagText: {
    ...typography.caption,
    fontSize: 11,
  },
  goalTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  goalTagText: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '500',
  },
  dependencyTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  dependencyTagText: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '500',
  },
  recurringTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  recurringTagText: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '500',
  },
  taskMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.xs,
    gap: spacing.md,
    marginLeft: spacing.sm + 8,
  },
  priorityBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  priorityText: {
    ...typography.caption,
    fontWeight: '600',
  },
  taskTime: {
    ...typography.caption,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xxl * 2,
    gap: spacing.md,
  },
  emptyText: {
    ...typography.body,
    textAlign: 'center',
  },
  goalIcon: {
    width: 22,
    height: 22,
    borderRadius: 11,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
    marginTop: 2,
  },
  goalBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  goalBadgeText: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '500',
  },
  progressText: {
    ...typography.caption,
    fontSize: 11,
  },
  progressBar: {
    height: 4,
    borderRadius: 2,
    marginTop: spacing.sm,
    marginLeft: spacing.sm + 8,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 2,
  },
});
