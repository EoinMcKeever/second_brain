import React, { useEffect, useState, useMemo } from 'react';
import { StyleSheet, ScrollView, Pressable, Modal, TextInput, Alert } from 'react-native';
import { useLocalSearchParams, router, Stack } from 'expo-router';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { View, Text } from '@/components/Themed';
import Colors from '@/constants/Colors';
import { spacing, borderRadius, typography } from '@/constants/Theme';
import { useColorScheme } from '@/components/useColorScheme';
import { useExerciseStore } from '@/stores/useExerciseStore';
import type { SessionType, NewSessionType, IntensityLevel, SportProgress } from '@/types/models';

const INTENSITY_LABELS: Record<number, string> = {
  1: 'Very Light',
  2: 'Light',
  3: 'Moderate',
  4: 'Hard',
  5: 'Very Hard',
};

export default function SportDetailScreen() {
  const { sportId } = useLocalSearchParams<{ sportId: string }>();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  const {
    sports,
    sessionTypes,
    exerciseGoals,
    sessionLogs,
    getSportById,
    getSessionTypesBySport,
    getGoalForSessionType,
    getWeeklyProgress,
    getMinimumsTotal,
    createSessionType,
    updateSport,
    setSportGoal,
    logSession,
    setGoal,
    initialize,
    loading,
  } = useExerciseStore();

  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showGoalModal, setShowGoalModal] = useState(false);
  const [newSessionTypeName, setNewSessionTypeName] = useState('');
  const [newDuration, setNewDuration] = useState('60');
  const [newIntensity, setNewIntensity] = useState<IntensityLevel>(3);
  const [newSchedulingMode, setNewSchedulingMode] = useState<'FLEX' | 'FIXED_OPTIONS'>('FLEX');
  const [editSportName, setEditSportName] = useState('');
  const [selectedGoal, setSelectedGoal] = useState<number | null>(null);

  useEffect(() => {
    if (!sports.length) {
      initialize();
    }
  }, []);

  const sport = getSportById(sportId || '');
  const sportSessionTypes = sport ? getSessionTypesBySport(sport.id).filter(st => st.isActive) : [];

  useEffect(() => {
    if (sport) {
      setEditSportName(sport.name);
      setSelectedGoal(sport.weeklyGoal);
    }
  }, [sport]);

  // Get sport progress from store
  const allProgress = getWeeklyProgress();
  const sportProgress = useMemo(() => {
    return allProgress.find(p => p.sportId === sportId) || null;
  }, [allProgress, sportId]);

  // Calculate minimums total for validation
  const minimumsTotal = sport ? getMinimumsTotal(sport.id) : 0;

  // Recent sessions for this sport
  const recentSessions = sessionLogs
    .filter(log => sportSessionTypes.some(st => st.id === log.sessionTypeId))
    .slice(0, 5);

  const handleAddSessionType = async () => {
    if (!sport || !newSessionTypeName.trim()) return;

    try {
      await createSessionType({
        sportId: sport.id,
        name: newSessionTypeName.trim(),
        schedulingMode: newSchedulingMode,
        defaultDurationMinutes: parseInt(newDuration, 10) || 60,
        defaultLocationId: null,
        intensityLevel: newIntensity,
        muscleGroups: null,
        icon: null,
        color: null,
        sortIndex: sportSessionTypes.length,
        isActive: true,
      });
      setShowAddModal(false);
      resetAddForm();
    } catch (error) {
      Alert.alert('Error', 'Failed to create session type');
    }
  };

  const handleUpdateSport = async () => {
    if (!sport || !editSportName.trim()) return;

    try {
      await updateSport(sport.id, { name: editSportName.trim() });
      setShowEditModal(false);
    } catch (error) {
      Alert.alert('Error', 'Failed to update sport');
    }
  };

  const resetAddForm = () => {
    setNewSessionTypeName('');
    setNewDuration('60');
    setNewIntensity(3);
    setNewSchedulingMode('FLEX');
  };

  const handleSetSportGoal = async () => {
    if (!sport) return;

    try {
      await setSportGoal(sport.id, selectedGoal);
      setShowGoalModal(false);
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to set sport goal');
    }
  };

  const openGoalModal = () => {
    setSelectedGoal(sport?.weeklyGoal ?? null);
    setShowGoalModal(true);
  };

  if (loading || !sport) {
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
          title: sport.name,
          headerBackTitle: 'Exercise',
          headerRight: () => (
            <Pressable onPress={() => setShowEditModal(true)} hitSlop={8}>
              <FontAwesome name="pencil" size={20} color={colors.primary} />
            </Pressable>
          ),
        }}
      />

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.content}>
        {/* Weekly Goal Progress */}
        <View style={[styles.progressCard, { backgroundColor: colors.cardBackground }]}>
          <Pressable style={styles.progressHeader} onPress={openGoalModal}>
            <Text style={[styles.progressTitle, { color: colors.text }]}>Weekly Goal</Text>
            <View style={styles.goalEditRow}>
              {sport.weeklyGoal !== null ? (
                <Text style={[styles.progressCount, { color: sport.color || colors.primary }]}>
                  {sportProgress?.sportCompleted || 0}/{sport.weeklyGoal}
                </Text>
              ) : (
                <Text style={[styles.noGoalText, { color: colors.secondaryText }]}>Set Goal</Text>
              )}
              <FontAwesome name="pencil" size={14} color={colors.secondaryText} style={{ marginLeft: spacing.xs }} />
            </View>
          </Pressable>

          {sport.weeklyGoal !== null && sportProgress && (
            <>
              <View style={[styles.progressBar, { backgroundColor: colors.border }]}>
                <View
                  style={[
                    styles.progressFill,
                    {
                      backgroundColor: sport.color || colors.primary,
                      width: `${sportProgress.sportPercentage}%`,
                    },
                  ]}
                />
              </View>
              <Text style={[styles.progressPercent, { color: colors.secondaryText }]}>
                {sportProgress.sportPercentage}% complete this week
              </Text>

              {/* Minimums Breakdown */}
              {sportProgress.sessionTypeProgress.length > 0 && (
                <View style={styles.minimumsSection}>
                  <Text style={[styles.minimumsTitle, { color: colors.secondaryText }]}>
                    Minimums:
                  </Text>
                  {sportProgress.sessionTypeProgress.map((stp) => (
                    <View key={stp.sessionTypeId} style={styles.minimumRow}>
                      <FontAwesome
                        name={stp.minSatisfied ? 'check-circle' : 'circle-o'}
                        size={14}
                        color={stp.minSatisfied ? colors.success : colors.secondaryText}
                      />
                      <Text style={[styles.minimumText, { color: colors.text }]}>
                        {stp.sessionTypeName}: {stp.completed}/{stp.minRequired}
                      </Text>
                    </View>
                  ))}
                  {sportProgress.flexibleRemaining > 0 && (
                    <Text style={[styles.flexibleText, { color: colors.secondaryText }]}>
                      + {sportProgress.flexibleRemaining} flexible session{sportProgress.flexibleRemaining !== 1 ? 's' : ''} left
                    </Text>
                  )}
                </View>
              )}
            </>
          )}

          {sport.weeklyGoal === null && (
            <Text style={[styles.noGoalHint, { color: colors.secondaryText }]}>
              Tap to set a weekly training goal for {sport.name}
            </Text>
          )}
        </View>

        {/* Session Types */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Session Types</Text>
            <Pressable onPress={() => setShowAddModal(true)}>
              <FontAwesome name="plus" size={18} color={colors.primary} />
            </Pressable>
          </View>

          {sportSessionTypes.length > 0 ? (
            sportSessionTypes.map((st) => {
              const goal = getGoalForSessionType(st.id);
              return (
                <Pressable
                  key={st.id}
                  style={[styles.sessionTypeCard, { backgroundColor: colors.cardBackground }]}
                  onPress={() => router.push(`/exercise/session/${st.id}` as any)}
                >
                  <View style={styles.sessionTypeInfo}>
                    <View style={styles.sessionTypeHeader}>
                      <Text style={[styles.sessionTypeName, { color: colors.text }]}>
                        {st.name}
                      </Text>
                      <View
                        style={[
                          styles.modeTag,
                          {
                            backgroundColor:
                              st.schedulingMode === 'FLEX'
                                ? colors.success + '20'
                                : colors.warning + '20',
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.modeText,
                            {
                              color:
                                st.schedulingMode === 'FLEX' ? colors.success : colors.warning,
                            },
                          ]}
                        >
                          {st.schedulingMode}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.sessionTypeMeta}>
                      <Text style={[styles.sessionTypeDetail, { color: colors.secondaryText }]}>
                        {st.defaultDurationMinutes} min
                      </Text>
                      <Text style={[styles.sessionTypeDetail, { color: colors.secondaryText }]}>
                        {INTENSITY_LABELS[st.intensityLevel]} intensity
                      </Text>
                      {goal ? (
                        <Text style={[styles.sessionTypeDetail, { color: sport.color || colors.primary }]}>
                          min {goal.minPerWeek}x/wk
                        </Text>
                      ) : (
                        <Text style={[styles.sessionTypeDetail, { color: colors.secondaryText }]}>
                          (flexible)
                        </Text>
                      )}
                    </View>
                  </View>
                  <FontAwesome name="chevron-right" size={14} color={colors.secondaryText} />
                </Pressable>
              );
            })
          ) : (
            <View style={styles.emptyState}>
              <Text style={[styles.emptyText, { color: colors.secondaryText }]}>
                No session types yet. Add one to get started!
              </Text>
            </View>
          )}
        </View>

        {/* Recent Sessions */}
        {recentSessions.length > 0 && (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Recent Sessions</Text>
            {recentSessions.map((log) => {
              const sessionType = sessionTypes.find(st => st.id === log.sessionTypeId);
              const date = new Date(log.completedAt);
              return (
                <View
                  key={log.id}
                  style={[styles.logCard, { backgroundColor: colors.cardBackground }]}
                >
                  <View style={styles.logInfo}>
                    <Text style={[styles.logTitle, { color: colors.text }]}>
                      {sessionType?.name || 'Session'}
                    </Text>
                    <Text style={[styles.logMeta, { color: colors.secondaryText }]}>
                      {date.toLocaleDateString()} • {log.durationMinutes} min • RPE {log.perceivedEffort}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Add Session Type Modal */}
      <Modal visible={showAddModal} transparent animationType="slide">
        <Pressable style={styles.modalOverlay} onPress={() => setShowAddModal(false)}>
          <View
            style={[styles.modalContent, { backgroundColor: colors.background }]}
            onStartShouldSetResponder={() => true}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>Add Session Type</Text>
              <Pressable onPress={() => setShowAddModal(false)} hitSlop={8}>
                <FontAwesome name="times" size={24} color={colors.secondaryText} />
              </Pressable>
            </View>

            <View style={styles.inputGroup}>
              <Text style={[styles.inputLabel, { color: colors.secondaryText }]}>Name</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.cardBackground, color: colors.text, borderColor: colors.border }]}
                value={newSessionTypeName}
                onChangeText={setNewSessionTypeName}
                placeholder="e.g., Upper Body, Easy Run"
                placeholderTextColor={colors.placeholder}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={[styles.inputLabel, { color: colors.secondaryText }]}>Scheduling Mode</Text>
              <View style={styles.modeSelector}>
                <Pressable
                  style={[
                    styles.modeOption,
                    {
                      backgroundColor: newSchedulingMode === 'FLEX' ? colors.primary + '20' : colors.cardBackground,
                      borderColor: newSchedulingMode === 'FLEX' ? colors.primary : colors.border,
                    },
                  ]}
                  onPress={() => setNewSchedulingMode('FLEX')}
                >
                  <Text style={[styles.modeOptionText, { color: newSchedulingMode === 'FLEX' ? colors.primary : colors.secondaryText }]}>
                    Flex
                  </Text>
                  <Text style={[styles.modeOptionDesc, { color: colors.secondaryText }]}>
                    Schedule anytime
                  </Text>
                </Pressable>
                <Pressable
                  style={[
                    styles.modeOption,
                    {
                      backgroundColor: newSchedulingMode === 'FIXED_OPTIONS' ? colors.primary + '20' : colors.cardBackground,
                      borderColor: newSchedulingMode === 'FIXED_OPTIONS' ? colors.primary : colors.border,
                    },
                  ]}
                  onPress={() => setNewSchedulingMode('FIXED_OPTIONS')}
                >
                  <Text style={[styles.modeOptionText, { color: newSchedulingMode === 'FIXED_OPTIONS' ? colors.primary : colors.secondaryText }]}>
                    Fixed Options
                  </Text>
                  <Text style={[styles.modeOptionDesc, { color: colors.secondaryText }]}>
                    Pick from classes
                  </Text>
                </Pressable>
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={[styles.inputLabel, { color: colors.secondaryText }]}>Duration (minutes)</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.cardBackground, color: colors.text, borderColor: colors.border }]}
                value={newDuration}
                onChangeText={setNewDuration}
                keyboardType="numeric"
                placeholder="60"
                placeholderTextColor={colors.placeholder}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={[styles.inputLabel, { color: colors.secondaryText }]}>Intensity</Text>
              <View style={styles.intensityRow}>
                {([1, 2, 3, 4, 5] as IntensityLevel[]).map((level) => (
                  <Pressable
                    key={level}
                    style={[
                      styles.intensityButton,
                      {
                        backgroundColor: newIntensity === level ? colors.primary + '20' : colors.cardBackground,
                        borderColor: newIntensity === level ? colors.primary : colors.border,
                      },
                    ]}
                    onPress={() => setNewIntensity(level)}
                  >
                    <Text style={[styles.intensityText, { color: newIntensity === level ? colors.primary : colors.secondaryText }]}>
                      {level}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <Text style={[styles.intensityLabel, { color: colors.secondaryText }]}>
                {INTENSITY_LABELS[newIntensity]}
              </Text>
            </View>

            <Pressable
              style={[styles.submitButton, { backgroundColor: newSessionTypeName.trim() ? colors.primary : colors.border }]}
              onPress={handleAddSessionType}
              disabled={!newSessionTypeName.trim()}
            >
              <Text style={styles.submitButtonText}>Add Session Type</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>

      {/* Edit Sport Modal */}
      <Modal visible={showEditModal} transparent animationType="slide">
        <Pressable style={styles.modalOverlay} onPress={() => setShowEditModal(false)}>
          <View
            style={[styles.modalContent, { backgroundColor: colors.background }]}
            onStartShouldSetResponder={() => true}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>Edit Sport</Text>
              <Pressable onPress={() => setShowEditModal(false)} hitSlop={8}>
                <FontAwesome name="times" size={24} color={colors.secondaryText} />
              </Pressable>
            </View>

            <View style={styles.inputGroup}>
              <Text style={[styles.inputLabel, { color: colors.secondaryText }]}>Name</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.cardBackground, color: colors.text, borderColor: colors.border }]}
                value={editSportName}
                onChangeText={setEditSportName}
                placeholder="Sport name"
                placeholderTextColor={colors.placeholder}
              />
            </View>

            <Pressable
              style={[styles.submitButton, { backgroundColor: editSportName.trim() ? colors.primary : colors.border }]}
              onPress={handleUpdateSport}
              disabled={!editSportName.trim()}
            >
              <Text style={styles.submitButtonText}>Save Changes</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>

      {/* Set Sport Goal Modal */}
      <Modal visible={showGoalModal} transparent animationType="slide">
        <Pressable style={styles.modalOverlay} onPress={() => setShowGoalModal(false)}>
          <View
            style={[styles.modalContent, { backgroundColor: colors.background }]}
            onStartShouldSetResponder={() => true}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>Set Weekly Goal</Text>
              <Pressable onPress={() => setShowGoalModal(false)} hitSlop={8}>
                <FontAwesome name="times" size={24} color={colors.secondaryText} />
              </Pressable>
            </View>

            <Text style={[styles.goalQuestion, { color: colors.text }]}>
              How many times per week?
            </Text>

            <View style={styles.goalSelector}>
              {[null, 1, 2, 3, 4, 5, 6, 7].map((num) => (
                <Pressable
                  key={num ?? 'none'}
                  style={[
                    styles.goalButton,
                    {
                      backgroundColor: selectedGoal === num
                        ? (sport.color || colors.primary) + '20'
                        : colors.cardBackground,
                      borderColor: selectedGoal === num
                        ? sport.color || colors.primary
                        : colors.border,
                      opacity: num !== null && num < minimumsTotal ? 0.4 : 1,
                    },
                  ]}
                  onPress={() => {
                    if (num !== null && num < minimumsTotal) {
                      Alert.alert(
                        'Cannot Set Goal',
                        `Goal must be at least ${minimumsTotal} to cover existing session type minimums.`
                      );
                      return;
                    }
                    setSelectedGoal(num);
                  }}
                >
                  <Text
                    style={[
                      styles.goalButtonText,
                      {
                        color: selectedGoal === num
                          ? sport.color || colors.primary
                          : colors.secondaryText,
                      },
                    ]}
                  >
                    {num ?? '–'}
                  </Text>
                </Pressable>
              ))}
            </View>

            {minimumsTotal > 0 && (
              <View style={styles.goalInfo}>
                <Text style={[styles.goalInfoText, { color: colors.secondaryText }]}>
                  Current minimums: {minimumsTotal}
                </Text>
                {selectedGoal !== null && (
                  <Text style={[styles.goalInfoText, { color: colors.secondaryText }]}>
                    Flexible sessions: {selectedGoal - minimumsTotal}
                  </Text>
                )}
              </View>
            )}

            <Pressable
              style={[styles.submitButton, { backgroundColor: sport.color || colors.primary }]}
              onPress={handleSetSportGoal}
            >
              <Text style={styles.submitButtonText}>
                {selectedGoal === null ? 'Clear Goal' : 'Save Goal'}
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
  // Progress Card
  progressCard: {
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.lg,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  progressTitle: {
    ...typography.body,
    fontWeight: '600',
  },
  progressCount: {
    ...typography.h3,
    fontWeight: '700',
  },
  goalEditRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  noGoalText: {
    ...typography.body,
    fontStyle: 'italic',
  },
  noGoalHint: {
    ...typography.caption,
    textAlign: 'center',
    marginTop: spacing.sm,
  },
  progressBar: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: spacing.xs,
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  progressPercent: {
    ...typography.caption,
  },
  minimumsSection: {
    marginTop: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.1)',
  },
  minimumsTitle: {
    ...typography.caption,
    fontWeight: '600',
    marginBottom: spacing.xs,
  },
  minimumRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: 4,
  },
  minimumText: {
    ...typography.caption,
  },
  flexibleText: {
    ...typography.caption,
    fontStyle: 'italic',
    marginTop: spacing.xs,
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
    ...typography.h3,
    marginBottom: spacing.sm,
  },
  // Session Type Cards
  sessionTypeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.sm,
  },
  sessionTypeInfo: {
    flex: 1,
  },
  sessionTypeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: 4,
  },
  sessionTypeName: {
    ...typography.body,
    fontWeight: '600',
  },
  modeTag: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
  },
  modeText: {
    ...typography.caption,
    fontSize: 10,
    fontWeight: '600',
  },
  sessionTypeMeta: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  sessionTypeDetail: {
    ...typography.caption,
  },
  // Log Cards
  logCard: {
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.sm,
  },
  logInfo: {
    flex: 1,
  },
  logTitle: {
    ...typography.body,
    fontWeight: '600',
  },
  logMeta: {
    ...typography.caption,
  },
  // Empty State
  emptyState: {
    paddingVertical: spacing.xl,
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
  modeSelector: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  modeOption: {
    flex: 1,
    padding: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    alignItems: 'center',
  },
  modeOptionText: {
    ...typography.body,
    fontWeight: '600',
  },
  modeOptionDesc: {
    ...typography.caption,
    marginTop: 2,
  },
  intensityRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  intensityButton: {
    flex: 1,
    height: 44,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  intensityText: {
    ...typography.body,
    fontWeight: '600',
  },
  intensityLabel: {
    ...typography.caption,
    textAlign: 'center',
    marginTop: spacing.xs,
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
  // Goal Modal
  goalQuestion: {
    ...typography.body,
    marginBottom: spacing.md,
  },
  goalSelector: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  goalButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
  },
  goalButtonText: {
    ...typography.body,
    fontWeight: '700',
  },
  goalInfo: {
    marginBottom: spacing.md,
    padding: spacing.sm,
    borderRadius: borderRadius.sm,
    backgroundColor: 'rgba(0,0,0,0.05)',
  },
  goalInfoText: {
    ...typography.caption,
  },
});
