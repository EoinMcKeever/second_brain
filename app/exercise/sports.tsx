import React, { useEffect, useState } from 'react';
import { StyleSheet, ScrollView, Pressable, Modal, TextInput, Alert } from 'react-native';
import { router, Stack } from 'expo-router';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { View, Text } from '@/components/Themed';
import Colors from '@/constants/Colors';
import { spacing, borderRadius, typography } from '@/constants/Theme';
import { useColorScheme } from '@/components/useColorScheme';
import { useExerciseStore } from '@/stores/useExerciseStore';

// Common sport icons
const SPORT_ICONS = [
  'heartbeat', 'bicycle', 'futbol-o', 'dribbble', 'road',
  'hand-rock-o', 'bolt', 'fire', 'child', 'life-ring'
];

// Common sport colors
const SPORT_COLORS = [
  '#E74C3C', '#3498DB', '#2ECC71', '#9B59B6', '#F1C40F',
  '#E67E22', '#1ABC9C', '#34495E', '#95A5A6', '#D35400'
];

export default function SportsManagementScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  const {
    sports,
    sessionTypes,
    exerciseGoals,
    loading,
    initialize,
    createSport,
    updateSport,
    deleteSport,
    toggleSportActive,
    getSessionTypesBySport,
  } = useExerciseStore();

  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingSportId, setEditingSportId] = useState<string | null>(null);
  const [sportName, setSportName] = useState('');
  const [sportIcon, setSportIcon] = useState('heartbeat');
  const [sportColor, setSportColor] = useState('#E74C3C');

  useEffect(() => {
    if (!sports.length) {
      initialize();
    }
  }, []);

  const handleAddSport = async () => {
    if (!sportName.trim()) return;

    try {
      await createSport({
        name: sportName.trim(),
        icon: sportIcon,
        color: sportColor,
        sortIndex: sports.length,
        isActive: true,
        weeklyGoal: null,
        preferredTimeOfDay: 'any',
      });
      setShowAddModal(false);
      resetForm();
    } catch (error) {
      Alert.alert('Error', 'Failed to create sport');
    }
  };

  const handleUpdateSport = async () => {
    if (!editingSportId || !sportName.trim()) return;

    try {
      await updateSport(editingSportId, {
        name: sportName.trim(),
        icon: sportIcon,
        color: sportColor,
      });
      setShowEditModal(false);
      resetForm();
    } catch (error) {
      Alert.alert('Error', 'Failed to update sport');
    }
  };

  const handleDeleteSport = (sportId: string, sportName: string) => {
    Alert.alert(
      'Delete Sport',
      `Are you sure you want to delete "${sportName}"? This will also delete all session types and logs.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteSport(sportId);
            } catch (error) {
              Alert.alert('Error', 'Failed to delete sport');
            }
          },
        },
      ]
    );
  };

  const handleEditSport = (sportId: string) => {
    const sport = sports.find(s => s.id === sportId);
    if (!sport) return;

    setEditingSportId(sportId);
    setSportName(sport.name);
    setSportIcon(sport.icon || 'heartbeat');
    setSportColor(sport.color || '#E74C3C');
    setShowEditModal(true);
  };

  const resetForm = () => {
    setEditingSportId(null);
    setSportName('');
    setSportIcon('heartbeat');
    setSportColor('#E74C3C');
  };

  const getTotalWeeklyGoal = (sportId: string): number | null => {
    const sport = sports.find(s => s.id === sportId);
    if (sport?.weeklyGoal !== null) {
      return sport?.weeklyGoal ?? null;
    }

    // Fall back to sum of session type minimums
    const sportSessionTypes = getSessionTypesBySport(sportId);
    let total = 0;
    for (const st of sportSessionTypes) {
      const goal = exerciseGoals.find(g => g.sessionTypeId === st.id && g.isActive);
      if (goal) total += goal.minPerWeek;
    }
    return total > 0 ? total : null;
  };

  if (loading) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <Stack.Screen options={{ title: 'My Sports', headerBackTitle: 'Exercise' }} />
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
          title: 'My Sports',
          headerBackTitle: 'Exercise',
          headerRight: () => (
            <Pressable onPress={() => setShowAddModal(true)} hitSlop={8}>
              <FontAwesome name="plus" size={20} color={colors.primary} />
            </Pressable>
          ),
        }}
      />

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.content}>
        {sports.length > 0 ? (
          sports.map((sport) => {
            const weeklyGoal = getTotalWeeklyGoal(sport.id);
            const sportSessionTypes = getSessionTypesBySport(sport.id).filter(st => st.isActive);

            return (
              <Pressable
                key={sport.id}
                style={[
                  styles.sportCard,
                  {
                    backgroundColor: colors.cardBackground,
                    opacity: sport.isActive ? 1 : 0.5,
                  },
                ]}
                onPress={() => router.push(`/exercise/${sport.id}` as any)}
              >
                <View
                  style={[
                    styles.sportIcon,
                    { backgroundColor: (sport.color || colors.primary) + '20' },
                  ]}
                >
                  <FontAwesome
                    name={(sport.icon as any) || 'heartbeat'}
                    size={20}
                    color={sport.color || colors.primary}
                  />
                </View>
                <View style={styles.sportInfo}>
                  <Text style={[styles.sportName, { color: colors.text }]}>
                    {sport.name}
                  </Text>
                  <View style={styles.sportMeta}>
                    {weeklyGoal !== null && weeklyGoal > 0 && (
                      <Text style={[styles.sportDetail, { color: colors.secondaryText }]}>
                        {weeklyGoal}x/week
                      </Text>
                    )}
                    <Text style={[styles.sportDetail, { color: colors.secondaryText }]}>
                      {sportSessionTypes.length} session type{sportSessionTypes.length !== 1 ? 's' : ''}
                    </Text>
                    {!sport.isActive && (
                      <Text style={[styles.inactiveTag, { color: colors.error }]}>Inactive</Text>
                    )}
                  </View>
                </View>
                <View style={styles.sportActions}>
                  <Pressable
                    style={styles.actionButton}
                    onPress={(e) => {
                      e.stopPropagation();
                      handleEditSport(sport.id);
                    }}
                    hitSlop={8}
                  >
                    <FontAwesome name="pencil" size={16} color={colors.primary} />
                  </Pressable>
                  <Pressable
                    style={styles.actionButton}
                    onPress={(e) => {
                      e.stopPropagation();
                      toggleSportActive(sport.id);
                    }}
                    hitSlop={8}
                  >
                    <FontAwesome
                      name={sport.isActive ? 'eye' : 'eye-slash'}
                      size={16}
                      color={colors.secondaryText}
                    />
                  </Pressable>
                  <Pressable
                    style={styles.actionButton}
                    onPress={(e) => {
                      e.stopPropagation();
                      handleDeleteSport(sport.id, sport.name);
                    }}
                    hitSlop={8}
                  >
                    <FontAwesome name="trash-o" size={16} color={colors.error} />
                  </Pressable>
                </View>
              </Pressable>
            );
          })
        ) : (
          <View style={styles.emptyState}>
            <FontAwesome name="heartbeat" size={64} color={colors.secondaryText} />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>No Sports Yet</Text>
            <Text style={[styles.emptyText, { color: colors.secondaryText }]}>
              Add a sport to start tracking your workouts
            </Text>
            <Pressable
              style={[styles.addButton, { backgroundColor: colors.primary }]}
              onPress={() => setShowAddModal(true)}
            >
              <Text style={styles.addButtonText}>Add Your First Sport</Text>
            </Pressable>
          </View>
        )}
      </ScrollView>

      {/* Add/Edit Sport Modal */}
      <Modal visible={showAddModal || showEditModal} transparent animationType="slide">
        <Pressable
          style={styles.modalOverlay}
          onPress={() => {
            setShowAddModal(false);
            setShowEditModal(false);
            resetForm();
          }}
        >
          <View
            style={[styles.modalContent, { backgroundColor: colors.background }]}
            onStartShouldSetResponder={() => true}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                {showEditModal ? 'Edit Sport' : 'Add Sport'}
              </Text>
              <Pressable
                onPress={() => {
                  setShowAddModal(false);
                  setShowEditModal(false);
                  resetForm();
                }}
                hitSlop={8}
              >
                <FontAwesome name="times" size={24} color={colors.secondaryText} />
              </Pressable>
            </View>

            <View style={styles.inputGroup}>
              <Text style={[styles.inputLabel, { color: colors.secondaryText }]}>Name</Text>
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.cardBackground,
                    color: colors.text,
                    borderColor: colors.border,
                  },
                ]}
                value={sportName}
                onChangeText={setSportName}
                placeholder="e.g., Gym, Running, Boxing"
                placeholderTextColor={colors.placeholder}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={[styles.inputLabel, { color: colors.secondaryText }]}>Icon</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={styles.iconRow}>
                  {SPORT_ICONS.map((icon) => (
                    <Pressable
                      key={icon}
                      style={[
                        styles.iconOption,
                        {
                          backgroundColor:
                            sportIcon === icon ? sportColor + '20' : colors.cardBackground,
                          borderColor: sportIcon === icon ? sportColor : colors.border,
                        },
                      ]}
                      onPress={() => setSportIcon(icon)}
                    >
                      <FontAwesome
                        name={icon as any}
                        size={20}
                        color={sportIcon === icon ? sportColor : colors.secondaryText}
                      />
                    </Pressable>
                  ))}
                </View>
              </ScrollView>
            </View>

            <View style={styles.inputGroup}>
              <Text style={[styles.inputLabel, { color: colors.secondaryText }]}>Color</Text>
              <View style={styles.colorRow}>
                {SPORT_COLORS.map((color) => (
                  <Pressable
                    key={color}
                    style={[
                      styles.colorOption,
                      {
                        backgroundColor: color,
                        borderWidth: sportColor === color ? 3 : 0,
                        borderColor: colors.text,
                      },
                    ]}
                    onPress={() => setSportColor(color)}
                  />
                ))}
              </View>
            </View>

            {/* Preview */}
            <View style={styles.inputGroup}>
              <Text style={[styles.inputLabel, { color: colors.secondaryText }]}>Preview</Text>
              <View style={[styles.previewCard, { backgroundColor: colors.cardBackground }]}>
                <View style={[styles.previewIcon, { backgroundColor: sportColor + '20' }]}>
                  <FontAwesome name={sportIcon as any} size={24} color={sportColor} />
                </View>
                <Text style={[styles.previewName, { color: colors.text }]}>
                  {sportName || 'Sport Name'}
                </Text>
              </View>
            </View>

            <Pressable
              style={[
                styles.submitButton,
                { backgroundColor: sportName.trim() ? colors.primary : colors.border },
              ]}
              onPress={showEditModal ? handleUpdateSport : handleAddSport}
              disabled={!sportName.trim()}
            >
              <Text style={styles.submitButtonText}>
                {showEditModal ? 'Save Changes' : 'Add Sport'}
              </Text>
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
  // Sport Card
  sportCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.sm,
  },
  sportIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  sportInfo: {
    flex: 1,
  },
  sportName: {
    ...typography.body,
    fontWeight: '600',
  },
  sportMeta: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: 2,
  },
  sportDetail: {
    ...typography.caption,
  },
  inactiveTag: {
    ...typography.caption,
    fontWeight: '600',
  },
  sportActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  actionButton: {
    padding: spacing.xs,
  },
  // Empty State
  emptyState: {
    alignItems: 'center',
    paddingVertical: spacing.xxl * 2,
    gap: spacing.md,
  },
  emptyTitle: {
    ...typography.h3,
    marginTop: spacing.md,
  },
  emptyText: {
    ...typography.body,
    textAlign: 'center',
    paddingHorizontal: spacing.xl,
  },
  addButton: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
    marginTop: spacing.md,
  },
  addButtonText: {
    color: '#fff',
    ...typography.body,
    fontWeight: '600',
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
  iconRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  iconOption: {
    width: 44,
    height: 44,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  colorOption: {
    width: 36,
    height: 36,
    borderRadius: 18,
  },
  previewCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: borderRadius.md,
  },
  previewIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  previewName: {
    ...typography.body,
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
});
