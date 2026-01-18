import React, { useState } from 'react';
import { StyleSheet, Pressable, Modal, ScrollView } from 'react-native';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { View, Text } from '@/components/Themed';
import Colors from '@/constants/Colors';
import { spacing, borderRadius, typography } from '@/constants/Theme';
import { useColorScheme } from '@/components/useColorScheme';
import type { Goal } from '@/types/models';

interface GoalPickerProps {
  goals: Goal[];
  selectedGoalId: string | null;
  onSelectGoal: (goalId: string | null) => void;
  disabled?: boolean;
  placeholder?: string;
}

export function GoalPicker({
  goals,
  selectedGoalId,
  onSelectGoal,
  disabled = false,
  placeholder = 'No goal (optional)',
}: GoalPickerProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  const [showModal, setShowModal] = useState(false);

  const selectedGoal = goals.find(g => g.id === selectedGoalId);

  const handleSelect = (goalId: string | null) => {
    onSelectGoal(goalId);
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
            name="bullseye"
            size={14}
            color={selectedGoal ? colors.primary : colors.secondaryText}
          />
          <Text
            style={[
              styles.pickerText,
              { color: selectedGoal ? colors.text : colors.secondaryText },
            ]}
          >
            {selectedGoal?.title || placeholder}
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
                Select Goal
              </Text>
              <Pressable onPress={() => setShowModal(false)} hitSlop={8}>
                <FontAwesome name="times" size={20} color={colors.secondaryText} />
              </Pressable>
            </View>

            <ScrollView style={styles.goalList}>
              {/* No Goal Option */}
              <Pressable
                style={[
                  styles.goalItem,
                  {
                    backgroundColor:
                      selectedGoalId === null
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
                  style={styles.goalIcon}
                />
                <Text
                  style={[
                    styles.goalName,
                    { color: colors.secondaryText },
                    selectedGoalId === null && { fontWeight: '600' },
                  ]}
                >
                  {placeholder}
                </Text>
                {selectedGoalId === null && (
                  <FontAwesome name="check" size={16} color={colors.primary} />
                )}
              </Pressable>

              {goals.length === 0 ? (
                <View style={styles.emptyState}>
                  <Text style={[styles.emptyText, { color: colors.secondaryText }]}>
                    No goals in this section
                  </Text>
                </View>
              ) : (
                goals.map(goal => (
                  <Pressable
                    key={goal.id}
                    style={[
                      styles.goalItem,
                      {
                        backgroundColor:
                          goal.id === selectedGoalId
                            ? colors.primary + '15'
                            : 'transparent',
                      },
                    ]}
                    onPress={() => handleSelect(goal.id)}
                  >
                    <FontAwesome
                      name="bullseye"
                      size={16}
                      color={colors.primary}
                      style={styles.goalIcon}
                    />
                    <View style={styles.goalInfo}>
                      <Text
                        style={[
                          styles.goalName,
                          { color: colors.text },
                          goal.id === selectedGoalId && { fontWeight: '600' },
                        ]}
                      >
                        {goal.title}
                      </Text>
                      {goal.targetDate && (
                        <Text style={[styles.goalDate, { color: colors.secondaryText }]}>
                          Target: {new Date(goal.targetDate).toLocaleDateString()}
                        </Text>
                      )}
                    </View>
                    {goal.id === selectedGoalId && (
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
  },
  pickerText: {
    ...typography.body,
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
  goalList: {
    maxHeight: 400,
  },
  goalItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    gap: spacing.sm,
  },
  goalIcon: {
    width: 24,
    textAlign: 'center',
  },
  goalInfo: {
    flex: 1,
  },
  goalName: {
    ...typography.body,
  },
  goalDate: {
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
