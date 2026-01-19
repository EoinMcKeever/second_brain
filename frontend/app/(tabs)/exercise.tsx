import React, { useEffect, useState, useCallback } from 'react';
import { StyleSheet, ScrollView, Pressable, Modal, TextInput, Alert } from 'react-native';
import { router } from 'expo-router';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { View, Text } from '@/components/Themed';
import Colors from '@/constants/Colors';
import { spacing, borderRadius, typography } from '@/constants/Theme';
import { useColorScheme } from '@/components/useColorScheme';
import { useExerciseStore } from '@/stores/useExerciseStore';
import type { Sport, SessionType, ClassSchedule, SportProgress } from '@/types/models';

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function ExerciseScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  const {
    sports,
    sessionTypes,
    exerciseGoals,
    sessionLogs,
    upcomingClasses,
    loading,
    initialize,
    getWeeklyProgress,
    getSportById,
    getSessionTypeById,
    getSessionTypesBySport,
    getSessionTypeWithInheritedProps,
    logSession,
  } = useExerciseStore();

  // Modal state
  const [showLogModal, setShowLogModal] = useState(false);
  const [selectedSportId, setSelectedSportId] = useState<string | null>(null);
  const [selectedSessionTypeId, setSelectedSessionTypeId] = useState<string | null>(null);
  const [logDuration, setLogDuration] = useState('60');
  const [logEffort, setLogEffort] = useState(5);
  const [logNotes, setLogNotes] = useState('');

  useEffect(() => {
    initialize();
  }, []);

  const weeklyProgress = getWeeklyProgress();
  const activeSports = sports.filter(s => s.isActive);

  const handleQuickLog = useCallback((sportId: string) => {
    const sport = getSportById(sportId);
    if (!sport) return;

    const sportSessionTypes = getSessionTypesBySport(sportId).filter(st => st.isActive);

    if (sportSessionTypes.length > 1) {
      // Show sport selected, allow picking session type
      setSelectedSportId(sportId);
      setSelectedSessionTypeId(null);
    } else if (sportSessionTypes.length === 1) {
      // Only one session type, select it directly
      setSelectedSportId(sportId);
      setSelectedSessionTypeId(sportSessionTypes[0].id);
      setLogDuration(String(sportSessionTypes[0].defaultDurationMinutes));
    } else {
      // No session types, log to sport level (shouldn't happen normally)
      setSelectedSportId(sportId);
      setSelectedSessionTypeId(null);
    }

    setShowLogModal(true);
  }, [getSportById, getSessionTypesBySport]);

  const handleSessionTypeSelect = useCallback((sessionTypeId: string) => {
    const sessionType = getSessionTypeById(sessionTypeId);
    if (sessionType) {
      setSelectedSessionTypeId(sessionTypeId);
      setLogDuration(String(sessionType.defaultDurationMinutes));
    }
  }, [getSessionTypeById]);

  const handleSubmitLog = async () => {
    if (!selectedSessionTypeId) {
      Alert.alert('Error', 'Please select a session type');
      return;
    }

    try {
      await logSession(
        selectedSessionTypeId,
        parseInt(logDuration, 10) || 60,
        logEffort,
        logNotes || undefined
      );
      setShowLogModal(false);
      resetLogForm();
    } catch (error) {
      Alert.alert('Error', 'Failed to log session');
    }
  };

  const resetLogForm = () => {
    setSelectedSportId(null);
    setSelectedSessionTypeId(null);
    setLogDuration('60');
    setLogEffort(5);
    setLogNotes('');
  };

  const closeLogModal = () => {
    setShowLogModal(false);
    resetLogForm();
  };

  const formatClassTime = (cls: ClassSchedule & { nextDate: Date }) => {
    const dayName = DAY_NAMES[cls.dayOfWeek];
    return `${dayName} ${cls.startTime}`;
  };

  const getSportWeeklyGoal = (sportId: string): number | null => {
    const sport = getSportById(sportId);
    if (!sport) return null;

    // Return the sport's weeklyGoal if set
    if (sport.weeklyGoal !== null) {
      return sport.weeklyGoal;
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
        <View style={styles.loadingState}>
          <FontAwesome name="spinner" size={32} color={colors.secondaryText} />
          <Text style={{ color: colors.secondaryText, marginTop: spacing.md }}>Loading...</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.content}>
        {/* Weekly Progress Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>This Week's Progress</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.progressRow}
          >
            {weeklyProgress.length > 0 ? (
              weeklyProgress.map((progress) => (
                <Pressable
                  key={progress.sportId}
                  style={[styles.progressCard, { backgroundColor: colors.cardBackground }]}
                  onPress={() => handleQuickLog(progress.sportId)}
                >
                  <View
                    style={[
                      styles.progressRing,
                      {
                        borderColor: progress.sportColor || colors.primary,
                        borderWidth: 3,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.progressCount,
                        { color: progress.sportColor || colors.primary },
                      ]}
                    >
                      {progress.sportCompleted}/{progress.sportGoal}
                    </Text>
                  </View>
                  <Text style={[styles.progressLabel, { color: colors.text }]} numberOfLines={1}>
                    {progress.sportName}
                  </Text>
                  <Text style={[styles.progressPercent, { color: colors.secondaryText }]}>
                    {progress.sportPercentage}%
                  </Text>
                </Pressable>
              ))
            ) : (
              <View style={styles.emptyProgress}>
                <Text style={[styles.emptyText, { color: colors.secondaryText }]}>
                  Set weekly goals to track progress
                </Text>
              </View>
            )}
          </ScrollView>
        </View>

        {/* Upcoming Sessions Section */}
        {upcomingClasses.length > 0 && (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Upcoming Classes</Text>
            {upcomingClasses.slice(0, 5).map((cls) => {
              const sessionType = getSessionTypeWithInheritedProps((cls as any).sessionTypeId || cls.activityId);
              const sport = sessionType ? getSportById(sessionType.sportId) : null;
              return (
                <Pressable
                  key={`${cls.id}-${cls.nextDate.toISOString()}`}
                  style={[styles.classCard, { backgroundColor: colors.cardBackground }]}
                  onPress={() => sessionType && router.push(`/exercise/session/${sessionType.id}` as any)}
                >
                  <View
                    style={[
                      styles.classIcon,
                      { backgroundColor: (sessionType?.effectiveColor || colors.primary) + '20' },
                    ]}
                  >
                    <FontAwesome
                      name={(sessionType?.effectiveIcon as any) || 'calendar'}
                      size={16}
                      color={sessionType?.effectiveColor || colors.primary}
                    />
                  </View>
                  <View style={styles.classInfo}>
                    <Text style={[styles.classTitle, { color: colors.text }]}>
                      {sport?.name || 'Activity'}
                      {sessionType && sessionType.name !== 'General' ? ` - ${sessionType.name}` : ''}
                      {cls.className ? ` (${cls.className})` : ''}
                    </Text>
                    <Text style={[styles.classTime, { color: colors.secondaryText }]}>
                      {formatClassTime(cls)}
                    </Text>
                  </View>
                  <FontAwesome name="chevron-right" size={14} color={colors.secondaryText} />
                </Pressable>
              );
            })}
          </View>
        )}

        {/* My Sports Section */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>My Sports</Text>
            <Pressable onPress={() => router.push('/exercise/sports' as any)}>
              <Text style={[styles.sectionLink, { color: colors.primary }]}>Manage</Text>
            </Pressable>
          </View>
          {activeSports.length > 0 ? (
            activeSports.map((sport) => {
              const weeklyGoal = getSportWeeklyGoal(sport.id);
              const sportSessionTypes = getSessionTypesBySport(sport.id).filter(st => st.isActive);
              return (
                <Pressable
                  key={sport.id}
                  style={[styles.sportCard, { backgroundColor: colors.cardBackground }]}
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
                      size={18}
                      color={sport.color || colors.primary}
                    />
                  </View>
                  <View style={styles.sportInfo}>
                    <Text style={[styles.sportTitle, { color: colors.text }]}>
                      {sport.name}
                    </Text>
                    <View style={styles.sportMeta}>
                      {weeklyGoal !== null && weeklyGoal > 0 && (
                        <Text style={[styles.sportTarget, { color: colors.secondaryText }]}>
                          {weeklyGoal}x/week
                        </Text>
                      )}
                      {sportSessionTypes.length > 0 && (
                        <Text style={[styles.sportTypes, { color: colors.secondaryText }]}>
                          {sportSessionTypes.length} session type{sportSessionTypes.length !== 1 ? 's' : ''}
                        </Text>
                      )}
                    </View>
                  </View>
                  <Pressable
                    style={[styles.quickLogButton, { backgroundColor: colors.primary + '15' }]}
                    onPress={(e) => {
                      e.stopPropagation();
                      handleQuickLog(sport.id);
                    }}
                  >
                    <FontAwesome name="plus" size={14} color={colors.primary} />
                  </Pressable>
                </Pressable>
              );
            })
          ) : (
            <View style={styles.emptyState}>
              <FontAwesome name="heartbeat" size={48} color={colors.secondaryText} />
              <Text style={[styles.emptyText, { color: colors.secondaryText }]}>
                No sports yet. Add some to get started!
              </Text>
              <Pressable
                style={[styles.addButton, { backgroundColor: colors.primary }]}
                onPress={() => router.push('/exercise/sports' as any)}
              >
                <Text style={styles.addButtonText}>Add Sports</Text>
              </Pressable>
            </View>
          )}
        </View>

      </ScrollView>

      {/* Log Session Modal */}
      <Modal visible={showLogModal} transparent animationType="slide">
        <Pressable style={styles.modalOverlay} onPress={closeLogModal}>
          <View
            style={[styles.modalContent, { backgroundColor: colors.background }]}
            onStartShouldSetResponder={() => true}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>Log Session</Text>
              <Pressable onPress={closeLogModal} hitSlop={8}>
                <FontAwesome name="times" size={24} color={colors.secondaryText} />
              </Pressable>
            </View>

            {/* Sport & Session Type Selection */}
            {selectedSportId && (() => {
              const sport = getSportById(selectedSportId);
              const sportSessionTypes = getSessionTypesBySport(selectedSportId).filter(st => st.isActive);

              if (!sport) return null;

              return (
                <View style={styles.selectionContainer}>
                  <View style={styles.selectedSportRow}>
                    <FontAwesome
                      name={(sport.icon as any) || 'heartbeat'}
                      size={20}
                      color={sport.color || colors.primary}
                    />
                    <Text style={[styles.selectedSportName, { color: colors.text }]}>
                      {sport.name}
                    </Text>
                  </View>

                  {sportSessionTypes.length > 1 && (
                    <>
                      <Text style={[styles.sessionTypeLabel, { color: colors.secondaryText }]}>
                        Select session type:
                      </Text>
                      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                        <View style={styles.sessionTypeRow}>
                          {sportSessionTypes.map(st => (
                            <Pressable
                              key={st.id}
                              style={[
                                styles.sessionTypeOption,
                                {
                                  backgroundColor:
                                    selectedSessionTypeId === st.id
                                      ? (sport.color || colors.primary) + '20'
                                      : colors.cardBackground,
                                  borderColor:
                                    selectedSessionTypeId === st.id
                                      ? sport.color || colors.primary
                                      : colors.border,
                                },
                              ]}
                              onPress={() => handleSessionTypeSelect(st.id)}
                            >
                              <Text
                                style={[
                                  styles.sessionTypeText,
                                  {
                                    color:
                                      selectedSessionTypeId === st.id
                                        ? sport.color || colors.primary
                                        : colors.secondaryText,
                                  },
                                ]}
                              >
                                {st.name}
                              </Text>
                            </Pressable>
                          ))}
                        </View>
                      </ScrollView>
                    </>
                  )}

                  {sportSessionTypes.length === 1 && (
                    <Text style={[styles.sessionTypeLabel, { color: colors.secondaryText }]}>
                      {sportSessionTypes[0].name}
                    </Text>
                  )}
                </View>
              );
            })()}

            {/* Duration Input */}
            <View style={styles.inputGroup}>
              <Text style={[styles.inputLabel, { color: colors.secondaryText }]}>
                Duration (minutes)
              </Text>
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.cardBackground,
                    color: colors.text,
                    borderColor: colors.border,
                  },
                ]}
                value={logDuration}
                onChangeText={setLogDuration}
                keyboardType="numeric"
                placeholder="60"
                placeholderTextColor={colors.placeholder}
              />
            </View>

            {/* Effort/RPE Input */}
            <View style={styles.inputGroup}>
              <Text style={[styles.inputLabel, { color: colors.secondaryText }]}>
                Perceived Effort (1-10)
              </Text>
              <View style={styles.effortRow}>
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
                  <Pressable
                    key={num}
                    style={[
                      styles.effortButton,
                      {
                        backgroundColor:
                          logEffort === num ? colors.primary + '20' : colors.cardBackground,
                        borderColor: logEffort === num ? colors.primary : colors.border,
                      },
                    ]}
                    onPress={() => setLogEffort(num)}
                  >
                    <Text
                      style={[
                        styles.effortText,
                        { color: logEffort === num ? colors.primary : colors.secondaryText },
                      ]}
                    >
                      {num}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

            {/* Notes Input */}
            <View style={styles.inputGroup}>
              <Text style={[styles.inputLabel, { color: colors.secondaryText }]}>
                Notes (optional)
              </Text>
              <TextInput
                style={[
                  styles.notesInput,
                  {
                    backgroundColor: colors.cardBackground,
                    color: colors.text,
                    borderColor: colors.border,
                  },
                ]}
                value={logNotes}
                onChangeText={setLogNotes}
                placeholder="How did it feel?"
                placeholderTextColor={colors.placeholder}
                multiline
              />
            </View>

            <Pressable
              style={[
                styles.submitButton,
                {
                  backgroundColor: selectedSessionTypeId ? colors.primary : colors.border,
                },
              ]}
              onPress={handleSubmitLog}
              disabled={!selectedSessionTypeId}
            >
              <Text style={styles.submitButtonText}>Log Session</Text>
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
  sectionLink: {
    ...typography.body,
    fontWeight: '600',
  },
  // Progress Cards
  progressRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingRight: spacing.md,
  },
  progressCard: {
    width: 90,
    padding: spacing.md,
    borderRadius: borderRadius.md,
    alignItems: 'center',
  },
  progressRing: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  progressCount: {
    ...typography.caption,
    fontWeight: '700',
    fontSize: 12,
  },
  progressLabel: {
    ...typography.caption,
    fontWeight: '600',
    textAlign: 'center',
  },
  progressPercent: {
    ...typography.caption,
    fontSize: 10,
  },
  emptyProgress: {
    paddingVertical: spacing.lg,
  },
  emptyText: {
    ...typography.body,
    textAlign: 'center',
  },
  // Class Cards
  classCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.sm,
  },
  classIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  classInfo: {
    flex: 1,
  },
  classTitle: {
    ...typography.body,
    fontWeight: '600',
  },
  classTime: {
    ...typography.caption,
  },
  // Sport Cards
  sportCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.sm,
  },
  sportIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  sportInfo: {
    flex: 1,
  },
  sportTitle: {
    ...typography.body,
    fontWeight: '600',
  },
  sportMeta: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: 2,
  },
  sportTarget: {
    ...typography.caption,
  },
  sportTypes: {
    ...typography.caption,
  },
  quickLogButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Empty State
  emptyState: {
    alignItems: 'center',
    paddingVertical: spacing.xxl,
    gap: spacing.md,
  },
  addButton: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
    marginTop: spacing.sm,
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
  selectionContainer: {
    marginBottom: spacing.md,
  },
  selectedSportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  selectedSportName: {
    ...typography.body,
    fontWeight: '600',
  },
  sessionTypeLabel: {
    ...typography.caption,
    marginTop: spacing.xs,
    marginBottom: spacing.xs,
  },
  sessionTypeRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  sessionTypeOption: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 1,
  },
  sessionTypeText: {
    ...typography.caption,
    fontWeight: '500',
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
  notesInput: {
    height: 80,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    textAlignVertical: 'top',
    ...typography.body,
  },
  effortRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  effortButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  effortText: {
    ...typography.caption,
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
