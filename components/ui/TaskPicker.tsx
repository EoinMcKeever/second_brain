import React, { useState } from 'react';
import { StyleSheet, Pressable, Modal, ScrollView } from 'react-native';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { View, Text } from '@/components/Themed';
import Colors from '@/constants/Colors';
import { spacing, borderRadius, typography } from '@/constants/Theme';
import { useColorScheme } from '@/components/useColorScheme';
import type { Task } from '@/types/models';

interface TaskPickerProps {
  tasks: Task[];
  selectedTaskId: string | null;
  onSelectTask: (taskId: string | null) => void;
  disabled?: boolean;
  placeholder?: string;
}

export function TaskPicker({
  tasks,
  selectedTaskId,
  onSelectTask,
  disabled = false,
  placeholder = 'No task (optional)',
}: TaskPickerProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  const [showModal, setShowModal] = useState(false);

  const selectedTask = tasks.find(t => t.id === selectedTaskId);
  // Filter to only show incomplete tasks
  const availableTasks = tasks.filter(t => t.status === 'todo');

  const handleSelect = (taskId: string | null) => {
    onSelectTask(taskId);
    setShowModal(false);
  };

  return (
    <>
      <Pressable
        style={[
          styles.picker,
          {
            backgroundColor: colors.cardBackground,
            borderColor: colors.border,
          },
          disabled && styles.pickerDisabled,
        ]}
        onPress={() => !disabled && setShowModal(true)}
        disabled={disabled}
      >
        <View style={styles.pickerContent}>
          <FontAwesome
            name="check-square-o"
            size={14}
            color={selectedTask ? colors.primary : colors.secondaryText}
          />
          <Text
            style={[
              styles.pickerText,
              { color: selectedTask ? colors.text : colors.secondaryText },
            ]}
            numberOfLines={1}
          >
            {selectedTask?.title || placeholder}
          </Text>
        </View>
        <FontAwesome
          name="chevron-down"
          size={12}
          color={colors.secondaryText}
        />
      </Pressable>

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
                Link to Task
              </Text>
              <Pressable onPress={() => setShowModal(false)} hitSlop={8}>
                <FontAwesome name="times" size={20} color={colors.secondaryText} />
              </Pressable>
            </View>

            <ScrollView style={styles.taskList}>
              {/* No Task Option */}
              <Pressable
                style={[
                  styles.taskItem,
                  {
                    backgroundColor:
                      selectedTaskId === null
                        ? colors.primary + '15'
                        : 'transparent',
                  },
                ]}
                onPress={() => handleSelect(null)}
              >
                <FontAwesome
                  name="minus-circle"
                  size={16}
                  color={colors.secondaryText}
                  style={styles.taskIcon}
                />
                <Text
                  style={[
                    styles.taskName,
                    { color: colors.secondaryText },
                    selectedTaskId === null && { fontWeight: '600' },
                  ]}
                >
                  {placeholder}
                </Text>
                {selectedTaskId === null && (
                  <FontAwesome name="check" size={16} color={colors.primary} />
                )}
              </Pressable>

              {availableTasks.length === 0 ? (
                <View style={styles.emptyState}>
                  <Text style={[styles.emptyText, { color: colors.secondaryText }]}>
                    No tasks available
                  </Text>
                </View>
              ) : (
                availableTasks.map(task => (
                  <Pressable
                    key={task.id}
                    style={[
                      styles.taskItem,
                      {
                        backgroundColor:
                          task.id === selectedTaskId
                            ? colors.primary + '15'
                            : 'transparent',
                      },
                    ]}
                    onPress={() => handleSelect(task.id)}
                  >
                    <FontAwesome
                      name="check-square-o"
                      size={16}
                      color={colors.taskAccent}
                      style={styles.taskIcon}
                    />
                    <View style={styles.taskInfo}>
                      <Text
                        style={[
                          styles.taskName,
                          { color: colors.text },
                          task.id === selectedTaskId && { fontWeight: '600' },
                        ]}
                        numberOfLines={1}
                      >
                        {task.title}
                      </Text>
                      {task.dueDate && (
                        <Text style={[styles.taskDate, { color: colors.secondaryText }]}>
                          Due: {new Date(task.dueDate).toLocaleDateString()}
                        </Text>
                      )}
                    </View>
                    {task.id === selectedTaskId && (
                      <FontAwesome name="check" size={16} color={colors.primary} />
                    )}
                  </Pressable>
                ))
              )}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  picker: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
    borderWidth: 1,
  },
  pickerDisabled: {
    opacity: 0.5,
  },
  pickerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flex: 1,
  },
  pickerText: {
    ...typography.body,
    flex: 1,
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
    maxHeight: '70%',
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
  taskList: {
    maxHeight: 400,
  },
  taskItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    gap: spacing.sm,
  },
  taskIcon: {
    width: 24,
    textAlign: 'center',
  },
  taskInfo: {
    flex: 1,
  },
  taskName: {
    ...typography.body,
  },
  taskDate: {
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
});
