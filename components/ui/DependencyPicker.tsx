import React, { useState } from 'react';
import { StyleSheet, Pressable, Modal, ScrollView } from 'react-native';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { View, Text } from '@/components/Themed';
import Colors from '@/constants/Colors';
import { spacing, borderRadius, typography } from '@/constants/Theme';
import { useColorScheme } from '@/components/useColorScheme';
import type { Task } from '@/types/models';

interface DependencyPickerProps {
  availableTasks: Task[];  // Tasks that can be selected as dependencies
  selectedTaskIds: string[];  // Currently selected dependency task IDs
  onSelectTasks: (taskIds: string[]) => void;
  disabled?: boolean;
  currentTaskId?: string;  // ID of the task being edited (to exclude from list)
}

export function DependencyPicker({
  availableTasks,
  selectedTaskIds,
  onSelectTasks,
  disabled = false,
  currentTaskId,
}: DependencyPickerProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  const [showModal, setShowModal] = useState(false);
  const [tempSelectedIds, setTempSelectedIds] = useState<string[]>(selectedTaskIds);

  // Filter out the current task and completed tasks
  const selectableTasks = availableTasks.filter(
    t => t.id !== currentTaskId && t.status !== 'done'
  );

  const selectedTasks = availableTasks.filter(t => selectedTaskIds.includes(t.id));

  const handleOpenModal = () => {
    setTempSelectedIds(selectedTaskIds);
    setShowModal(true);
  };

  const handleToggleTask = (taskId: string) => {
    if (tempSelectedIds.includes(taskId)) {
      setTempSelectedIds(tempSelectedIds.filter(id => id !== taskId));
    } else {
      setTempSelectedIds([...tempSelectedIds, taskId]);
    }
  };

  const handleSave = () => {
    onSelectTasks(tempSelectedIds);
    setShowModal(false);
  };

  const handleRemoveTask = (taskId: string) => {
    onSelectTasks(selectedTaskIds.filter(id => id !== taskId));
  };

  return (
    <>
      <View style={styles.container}>
        {/* Selected tasks as chips */}
        {selectedTasks.length > 0 && (
          <View style={styles.chipsContainer}>
            {selectedTasks.map(task => (
              <View
                key={task.id}
                style={[styles.chip, { backgroundColor: colors.primary + '20' }]}
              >
                <FontAwesome name="link" size={10} color={colors.primary} />
                <Text
                  style={[styles.chipText, { color: colors.primary }]}
                  numberOfLines={1}
                >
                  {task.title}
                </Text>
                <Pressable
                  onPress={() => handleRemoveTask(task.id)}
                  hitSlop={8}
                  style={styles.chipRemove}
                >
                  <FontAwesome name="times" size={12} color={colors.primary} />
                </Pressable>
              </View>
            ))}
          </View>
        )}

        {/* Add button */}
        <Pressable
          style={[
            styles.addButton,
            {
              backgroundColor: colors.cardBackground,
              borderColor: colors.border,
            },
            disabled && styles.addButtonDisabled,
          ]}
          onPress={handleOpenModal}
          disabled={disabled || selectableTasks.length === 0}
        >
          <FontAwesome
            name="link"
            size={14}
            color={colors.secondaryText}
          />
          <Text style={[styles.addButtonText, { color: colors.secondaryText }]}>
            {selectedTasks.length === 0
              ? 'Add dependencies...'
              : 'Add more...'}
          </Text>
          {selectableTasks.length === 0 && (
            <Text style={[styles.noTasksText, { color: colors.placeholder }]}>
              (no tasks available)
            </Text>
          )}
        </Pressable>
      </View>

      <Modal visible={showModal} transparent animationType="fade">
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setShowModal(false)}
        >
          <View
            style={[styles.modalContent, { backgroundColor: colors.background }]}
            onStartShouldSetResponder={() => true}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                Select Dependencies
              </Text>
              <Pressable onPress={() => setShowModal(false)} hitSlop={8}>
                <FontAwesome name="times" size={20} color={colors.secondaryText} />
              </Pressable>
            </View>

            <Text style={[styles.modalSubtitle, { color: colors.secondaryText }]}>
              This task can only be completed after the selected tasks are done
            </Text>

            <ScrollView style={styles.taskList}>
              {selectableTasks.length === 0 ? (
                <View style={styles.emptyState}>
                  <Text style={[styles.emptyText, { color: colors.secondaryText }]}>
                    No incomplete tasks available
                  </Text>
                </View>
              ) : (
                selectableTasks.map(task => {
                  const isSelected = tempSelectedIds.includes(task.id);
                  return (
                    <Pressable
                      key={task.id}
                      style={[
                        styles.taskItem,
                        {
                          backgroundColor: isSelected
                            ? colors.primary + '15'
                            : 'transparent',
                        },
                      ]}
                      onPress={() => handleToggleTask(task.id)}
                    >
                      <View
                        style={[
                          styles.checkbox,
                          {
                            borderColor: isSelected ? colors.primary : colors.border,
                            backgroundColor: isSelected ? colors.primary : 'transparent',
                          },
                        ]}
                      >
                        {isSelected && (
                          <FontAwesome name="check" size={10} color="#fff" />
                        )}
                      </View>
                      <View style={styles.taskInfo}>
                        <Text
                          style={[styles.taskTitle, { color: colors.text }]}
                          numberOfLines={2}
                        >
                          {task.title}
                        </Text>
                        {task.dueDate && (
                          <Text style={[styles.taskDue, { color: colors.secondaryText }]}>
                            Due: {new Date(task.dueDate).toLocaleDateString()}
                          </Text>
                        )}
                      </View>
                    </Pressable>
                  );
                })
              )}
            </ScrollView>

            <View style={styles.modalFooter}>
              <Pressable
                style={[styles.cancelButton, { borderColor: colors.border }]}
                onPress={() => setShowModal(false)}
              >
                <Text style={[styles.cancelButtonText, { color: colors.text }]}>
                  Cancel
                </Text>
              </Pressable>
              <Pressable
                style={[styles.saveButton, { backgroundColor: colors.primary }]}
                onPress={handleSave}
              >
                <Text style={styles.saveButtonText}>
                  Save ({tempSelectedIds.length})
                </Text>
              </Pressable>
            </View>
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.sm,
  },
  chipsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
    paddingLeft: spacing.sm,
    paddingRight: 4,
    borderRadius: borderRadius.sm,
    gap: spacing.xs,
    maxWidth: '100%',
  },
  chipText: {
    ...typography.caption,
    fontWeight: '500',
    flexShrink: 1,
  },
  chipRemove: {
    padding: 4,
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    gap: spacing.sm,
  },
  addButtonDisabled: {
    opacity: 0.5,
  },
  addButtonText: {
    ...typography.body,
  },
  noTasksText: {
    ...typography.caption,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    padding: spacing.lg,
  },
  modalContent: {
    width: '100%',
    maxHeight: '80%',
    borderRadius: borderRadius.lg,
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.05)',
  },
  modalTitle: {
    ...typography.h3,
  },
  modalSubtitle: {
    ...typography.caption,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
  },
  taskList: {
    maxHeight: 400,
  },
  taskItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    gap: spacing.md,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  taskInfo: {
    flex: 1,
  },
  taskTitle: {
    ...typography.body,
  },
  taskDue: {
    ...typography.caption,
    marginTop: 2,
  },
  emptyState: {
    padding: spacing.lg,
    alignItems: 'center',
  },
  emptyText: {
    ...typography.caption,
  },
  modalFooter: {
    flexDirection: 'row',
    padding: spacing.md,
    gap: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.05)',
  },
  cancelButton: {
    flex: 1,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    alignItems: 'center',
  },
  cancelButtonText: {
    ...typography.body,
    fontWeight: '600',
  },
  saveButton: {
    flex: 1,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
    alignItems: 'center',
  },
  saveButtonText: {
    ...typography.body,
    fontWeight: '600',
    color: '#fff',
  },
});
