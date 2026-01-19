import React, { useMemo } from 'react';
import {
  Modal,
  StyleSheet,
  Pressable,
  ScrollView,
  Dimensions,
} from 'react-native';
import { router } from 'expo-router';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { View, Text } from '@/components/Themed';
import Colors from '@/constants/Colors';
import { spacing, borderRadius, typography, shadows } from '@/constants/Theme';
import { useColorScheme } from '@/components/useColorScheme';
import { useTasksStore } from '@/stores/useTasksStore';
import { getTasksForTimeBlock } from '@/services/focusTimeBlocks';
import { TASK_TYPE_VISUALS } from '@/constants/TaskTypeVisuals';
import type { FocusTimeBlock, Task, SuggestedTask } from '@/types/models';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

interface FocusBlockModalProps {
  visible: boolean;
  block: FocusTimeBlock | null;
  onClose: () => void;
  tasks: Task[];
}

export default function FocusBlockModal({
  visible,
  block,
  onClose,
  tasks,
}: FocusBlockModalProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  const { updateTask } = useTasksStore();

  const suggestedTasks = useMemo(() => {
    if (!block) return [];
    return getTasksForTimeBlock(block, tasks);
  }, [block, tasks]);

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  };

  const handleStartNow = async (task: Task) => {
    const now = new Date();
    const endTime = new Date(now.getTime() + task.durationMinutes * 60 * 1000);

    await updateTask(task.id, {
      scheduledStart: now.toISOString(),
      scheduledEnd: endTime.toISOString(),
    });

    onClose();
  };

  const handleSchedule = (task: Task) => {
    onClose();
    router.push(`/tasks/${task.id}` as any);
  };

  const handleEditRule = () => {
    if (block) {
      onClose();
      router.push(`/scheduling/${block.ruleId}` as any);
    }
  };

  const handleViewAllTasks = () => {
    onClose();
    router.push('/(tabs)/todo' as any);
  };

  if (!block) return null;

  const primaryType = block.taskTypes[0] || 'general';
  const visual = TASK_TYPE_VISUALS[primaryType] || TASK_TYPE_VISUALS.general;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={[styles.container, { backgroundColor: colors.cardBackground }]}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={[styles.iconContainer, { backgroundColor: block.color + '20' }]}>
                <FontAwesome
                  name={visual.icon as any}
                  size={20}
                  color={block.color}
                />
              </View>
              <View style={styles.headerText}>
                <Text style={[styles.title, { color: colors.text }]}>
                  {block.ruleName}
                </Text>
                <Text style={[styles.timeRange, { color: colors.secondaryText }]}>
                  {formatTime(block.startTime)} - {formatTime(block.endTime)}
                </Text>
              </View>
            </View>
            <Pressable onPress={onClose} style={styles.closeButton}>
              <FontAwesome name="times" size={20} color={colors.secondaryText} />
            </Pressable>
          </View>

          {/* Task Types Badge */}
          <View style={styles.taskTypesRow}>
            {block.taskTypes.map(type => {
              const typeVisual = TASK_TYPE_VISUALS[type] || TASK_TYPE_VISUALS.general;
              return (
                <View
                  key={type}
                  style={[styles.typeBadge, { backgroundColor: typeVisual.color + '20' }]}
                >
                  <Text style={[styles.typeBadgeText, { color: typeVisual.color }]}>
                    {type.replace('_', ' ')}
                  </Text>
                </View>
              );
            })}
          </View>

          {/* Divider */}
          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          {/* Suggested Tasks */}
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              SUGGESTED TASKS ({suggestedTasks.length})
            </Text>
          </View>

          <ScrollView style={styles.taskList}>
            {suggestedTasks.length === 0 ? (
              <View style={styles.emptyState}>
                <FontAwesome name="inbox" size={32} color={colors.secondaryText} />
                <Text style={[styles.emptyText, { color: colors.secondaryText }]}>
                  No tasks match this time block
                </Text>
                <Text style={[styles.emptyHint, { color: colors.placeholder }]}>
                  Create tasks with matching types
                </Text>
              </View>
            ) : (
              suggestedTasks.map((suggested) => (
                <SuggestedTaskItem
                  key={suggested.task.id}
                  suggested={suggested}
                  colors={colors}
                  onStartNow={() => handleStartNow(suggested.task)}
                  onSchedule={() => handleSchedule(suggested.task)}
                />
              ))
            )}
          </ScrollView>

          {/* Footer Buttons */}
          <View style={styles.footer}>
            <Pressable
              style={[styles.footerButton, styles.outlineButton, { borderColor: colors.border }]}
              onPress={handleViewAllTasks}
            >
              <Text style={[styles.footerButtonText, { color: colors.text }]}>
                View All Tasks
              </Text>
            </Pressable>
            <Pressable
              style={[styles.footerButton, styles.ghostButton]}
              onPress={handleEditRule}
            >
              <Text style={[styles.footerButtonText, { color: colors.secondaryText }]}>
                Edit Block Rule
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

interface SuggestedTaskItemProps {
  suggested: SuggestedTask;
  colors: typeof Colors.light;
  onStartNow: () => void;
  onSchedule: () => void;
}

function SuggestedTaskItem({
  suggested,
  colors,
  onStartNow,
  onSchedule,
}: SuggestedTaskItemProps) {
  const { task, matchReasons } = suggested;

  const priorityColor = task.priority <= 2 ? colors.error : task.priority === 3 ? colors.warning : colors.secondaryText;

  return (
    <View style={[styles.taskItem, { borderBottomColor: colors.border }]}>
      <View style={styles.taskHeader}>
        <Text style={[styles.taskTitle, { color: colors.text }]} numberOfLines={2}>
          {task.title}
        </Text>
        <View style={[styles.priorityBadge, { backgroundColor: priorityColor + '20' }]}>
          <Text style={[styles.priorityText, { color: priorityColor }]}>
            P{task.priority}
          </Text>
        </View>
      </View>

      {matchReasons.length > 0 && (
        <Text style={[styles.matchReasons, { color: colors.secondaryText }]}>
          {matchReasons.join(' \u2022 ')}
        </Text>
      )}

      <View style={styles.taskActions}>
        <Pressable
          style={[styles.actionButton, { backgroundColor: colors.primary + '20' }]}
          onPress={onStartNow}
        >
          <FontAwesome name="play" size={12} color={colors.primary} />
          <Text style={[styles.actionText, { color: colors.primary }]}>Start Now</Text>
        </Pressable>
        <Pressable
          style={[styles.actionButton, { backgroundColor: colors.border }]}
          onPress={onSchedule}
        >
          <FontAwesome name="calendar" size={12} color={colors.text} />
          <Text style={[styles.actionText, { color: colors.text }]}>Schedule</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  container: {
    maxHeight: SCREEN_HEIGHT * 0.75,
    borderTopLeftRadius: borderRadius.xl,
    borderTopRightRadius: borderRadius.xl,
    ...shadows.lg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    padding: spacing.md,
    paddingBottom: spacing.sm,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconContainer: {
    width: 44,
    height: 44,
    borderRadius: borderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  headerText: {
    flex: 1,
  },
  title: {
    ...typography.h3,
  },
  timeRange: {
    ...typography.caption,
    marginTop: 2,
  },
  closeButton: {
    padding: spacing.sm,
    marginTop: -spacing.xs,
    marginRight: -spacing.xs,
  },
  taskTypesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: spacing.md,
    gap: spacing.xs,
    marginBottom: spacing.sm,
  },
  typeBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.sm,
  },
  typeBadgeText: {
    ...typography.small,
    fontWeight: '500',
    textTransform: 'capitalize',
  },
  divider: {
    height: 1,
    marginHorizontal: spacing.md,
  },
  sectionHeader: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  sectionTitle: {
    ...typography.small,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  taskList: {
    maxHeight: SCREEN_HEIGHT * 0.4,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
  },
  emptyText: {
    ...typography.body,
    marginTop: spacing.md,
  },
  emptyHint: {
    ...typography.caption,
    marginTop: spacing.xs,
  },
  taskItem: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
  },
  taskHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  taskTitle: {
    ...typography.body,
    fontWeight: '500',
    flex: 1,
    marginRight: spacing.sm,
  },
  priorityBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
  },
  priorityText: {
    ...typography.small,
    fontWeight: '600',
  },
  matchReasons: {
    ...typography.caption,
    marginTop: spacing.xs,
  },
  taskActions: {
    flexDirection: 'row',
    marginTop: spacing.sm,
    gap: spacing.sm,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.sm,
    gap: spacing.xs,
  },
  actionText: {
    ...typography.caption,
    fontWeight: '500',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: spacing.md,
    paddingTop: spacing.sm,
    gap: spacing.md,
  },
  footerButton: {
    flex: 1,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outlineButton: {
    borderWidth: 1,
  },
  ghostButton: {
    backgroundColor: 'transparent',
  },
  footerButtonText: {
    ...typography.body,
    fontWeight: '500',
  },
});
