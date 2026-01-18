import React, { useEffect, useState } from 'react';
import { StyleSheet, ScrollView, Pressable, Alert, TextInput, Modal } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { View, Text } from '@/components/Themed';
import Colors from '@/constants/Colors';
import { spacing, borderRadius, typography } from '@/constants/Theme';
import { useColorScheme } from '@/components/useColorScheme';
import { useLocationsStore } from '@/stores/useLocationsStore';
import { venueHoursRepo } from '@/services/database/repos/venueHoursRepo';
import type { VenueHours } from '@/types/models';

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// Common time options for quick selection
const TIME_OPTIONS = [
  '05:00', '05:30', '06:00', '06:30', '07:00', '07:30', '08:00', '08:30',
  '09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00', '12:30',
  '13:00', '13:30', '14:00', '14:30', '15:00', '15:30', '16:00', '16:30',
  '17:00', '17:30', '18:00', '18:30', '19:00', '19:30', '20:00', '20:30',
  '21:00', '21:30', '22:00', '22:30', '23:00', '23:30',
];

interface TimePickerModalProps {
  visible: boolean;
  value: string;
  onConfirm: (time: string) => void;
  onCancel: () => void;
  title: string;
  colors: any;
}

function TimePickerModal({ visible, value, onConfirm, onCancel, title, colors }: TimePickerModalProps) {
  const [selectedTime, setSelectedTime] = useState(value);

  return (
    <Modal visible={visible} transparent animationType="fade">
      <Pressable style={modalStyles.overlay} onPress={onCancel}>
        <View style={[modalStyles.container, { backgroundColor: colors.cardBackground }]}>
          <Text style={[modalStyles.title, { color: colors.text }]}>{title}</Text>
          <ScrollView style={modalStyles.timeList} contentContainerStyle={modalStyles.timeListContent}>
            {TIME_OPTIONS.map(time => (
              <Pressable
                key={time}
                style={[
                  modalStyles.timeOption,
                  { borderColor: colors.border },
                  selectedTime === time && { backgroundColor: colors.primary + '20', borderColor: colors.primary },
                ]}
                onPress={() => setSelectedTime(time)}
              >
                <Text style={[
                  modalStyles.timeOptionText,
                  { color: selectedTime === time ? colors.primary : colors.text }
                ]}>
                  {time}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
          <View style={modalStyles.actions}>
            <Pressable style={modalStyles.cancelButton} onPress={onCancel}>
              <Text style={[modalStyles.cancelText, { color: colors.secondaryText }]}>Cancel</Text>
            </Pressable>
            <Pressable
              style={[modalStyles.confirmButton, { backgroundColor: colors.primary }]}
              onPress={() => onConfirm(selectedTime)}
            >
              <Text style={modalStyles.confirmText}>Confirm</Text>
            </Pressable>
          </View>
        </View>
      </Pressable>
    </Modal>
  );
}

const modalStyles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  container: {
    width: '100%',
    maxHeight: '70%',
    borderRadius: borderRadius.lg,
    padding: spacing.md,
  },
  title: {
    ...typography.h3,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  timeList: {
    maxHeight: 300,
  },
  timeListContent: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    justifyContent: 'center',
  },
  timeOption: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    minWidth: 70,
    alignItems: 'center',
  },
  timeOptionText: {
    ...typography.body,
    fontWeight: '500',
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.lg,
  },
  cancelButton: {
    flex: 1,
    padding: spacing.md,
    alignItems: 'center',
  },
  cancelText: {
    ...typography.body,
    fontWeight: '600',
  },
  confirmButton: {
    flex: 1,
    padding: spacing.md,
    borderRadius: borderRadius.md,
    alignItems: 'center',
  },
  confirmText: {
    ...typography.body,
    fontWeight: '600',
    color: '#fff',
  },
});

interface DayHours {
  isOpen: boolean;
  openTime: string | null;
  closeTime: string | null;
}

const DEFAULT_HOURS: DayHours = {
  isOpen: true,
  openTime: '06:00',
  closeTime: '22:00',
};

export default function VenueHoursScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  const { locations } = useLocationsStore();
  const location = locations.find(l => l.id === id);

  const [hours, setHours] = useState<Record<number, DayHours>>({});
  const [loading, setLoading] = useState(true);
  const [hasChanges, setHasChanges] = useState(false);
  const [editingDay, setEditingDay] = useState<number | null>(null);
  const [editingField, setEditingField] = useState<'open' | 'close' | null>(null);

  useEffect(() => {
    loadHours();
  }, [id]);

  const loadHours = async () => {
    if (!id) return;
    setLoading(true);

    const venueHours = await venueHoursRepo.getByLocationId(id);
    const hoursMap: Record<number, DayHours> = {};

    // Initialize all days with default closed state
    for (let i = 0; i < 7; i++) {
      const dayHours = venueHours.find((h: VenueHours) => h.dayOfWeek === i);
      if (dayHours) {
        hoursMap[i] = {
          isOpen: dayHours.isOpen,
          openTime: dayHours.openTime,
          closeTime: dayHours.closeTime,
        };
      } else {
        hoursMap[i] = { isOpen: false, openTime: null, closeTime: null };
      }
    }

    setHours(hoursMap);
    setLoading(false);
  };

  const toggleDay = (day: number) => {
    setHours(prev => ({
      ...prev,
      [day]: prev[day].isOpen
        ? { isOpen: false, openTime: null, closeTime: null }
        : { ...DEFAULT_HOURS },
    }));
    setHasChanges(true);
  };

  const updateTime = (day: number, field: 'openTime' | 'closeTime', time: string) => {
    setHours(prev => ({
      ...prev,
      [day]: { ...prev[day], [field]: time },
    }));
    setHasChanges(true);
  };

  const applyToWeekdays = () => {
    const mondayHours = hours[1];
    if (!mondayHours.isOpen) {
      Alert.alert('Error', 'Please set Monday hours first');
      return;
    }

    setHours(prev => {
      const updated = { ...prev };
      for (let i = 1; i <= 5; i++) {
        updated[i] = { ...mondayHours };
      }
      return updated;
    });
    setHasChanges(true);
  };

  const applyToAll = () => {
    const mondayHours = hours[1];
    if (!mondayHours.isOpen) {
      Alert.alert('Error', 'Please set Monday hours first');
      return;
    }

    setHours(prev => {
      const updated = { ...prev };
      for (let i = 0; i < 7; i++) {
        updated[i] = { ...mondayHours };
      }
      return updated;
    });
    setHasChanges(true);
  };

  const handleSave = async () => {
    if (!id) return;

    try {
      // Convert hours map to weekly hours array
      const weeklyHours = Object.entries(hours).map(([day, dayHours]) => ({
        dayOfWeek: parseInt(day, 10),
        ...dayHours,
      }));

      await venueHoursRepo.setWeeklyHours(id, weeklyHours);
      setHasChanges(false);
      Alert.alert('Saved', 'Operating hours updated');
    } catch (error) {
      Alert.alert('Error', 'Failed to save hours');
    }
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

  if (loading) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <Stack.Screen options={{ title: 'Operating Hours' }} />
        <View style={styles.loadingState}>
          <Text style={{ color: colors.secondaryText }}>Loading...</Text>
        </View>
      </View>
    );
  }

  return (
    <>
      <Stack.Screen
        options={{
          title: 'Operating Hours',
          headerLeft: () => (
            <Pressable onPress={handleGoBack} style={{ marginLeft: spacing.sm }}>
              <FontAwesome name="chevron-left" size={20} color={colors.primary} />
            </Pressable>
          ),
          headerRight: () => (
            <Pressable
              onPress={handleSave}
              disabled={!hasChanges}
              style={{ opacity: hasChanges ? 1 : 0.5 }}
            >
              <Text style={[styles.saveButton, { color: colors.primary }]}>Save</Text>
            </Pressable>
          ),
        }}
      />

      <ScrollView
        style={[styles.container, { backgroundColor: colors.background }]}
        contentContainerStyle={styles.content}
      >
        {/* Location Header */}
        {location && (
          <View style={[styles.header, { backgroundColor: colors.cardBackground }]}>
            <View style={[styles.headerIcon, { backgroundColor: (location.color || colors.primary) + '20' }]}>
              <FontAwesome
                name={(location.icon as any) || 'building'}
                size={20}
                color={location.color || colors.primary}
              />
            </View>
            <Text style={[styles.headerName, { color: colors.text }]}>{location.name}</Text>
          </View>
        )}

        {/* Quick Actions */}
        <View style={styles.quickActions}>
          <Pressable
            style={[styles.quickAction, { backgroundColor: colors.cardBackground }]}
            onPress={applyToWeekdays}
          >
            <Text style={[styles.quickActionText, { color: colors.primary }]}>
              Apply to Weekdays
            </Text>
          </Pressable>
          <Pressable
            style={[styles.quickAction, { backgroundColor: colors.cardBackground }]}
            onPress={applyToAll}
          >
            <Text style={[styles.quickActionText, { color: colors.primary }]}>
              Apply to All Days
            </Text>
          </Pressable>
        </View>

        {/* Hours by Day */}
        {[1, 2, 3, 4, 5, 6, 0].map(day => {
          const dayHours = hours[day];
          return (
            <View
              key={day}
              style={[styles.dayCard, { backgroundColor: colors.cardBackground }]}
            >
              <Pressable
                style={styles.dayHeader}
                onPress={() => toggleDay(day)}
              >
                <View style={[
                  styles.dayToggle,
                  { backgroundColor: dayHours.isOpen ? colors.success : colors.border }
                ]}>
                  <View style={[
                    styles.dayToggleKnob,
                    { transform: [{ translateX: dayHours.isOpen ? 14 : 0 }] }
                  ]} />
                </View>
                <Text style={[styles.dayName, { color: colors.text }]}>
                  {DAY_NAMES[day]}
                </Text>
                {!dayHours.isOpen && (
                  <Text style={[styles.closedLabel, { color: colors.error }]}>Closed</Text>
                )}
              </Pressable>

              {dayHours.isOpen && (
                <View style={styles.timesRow}>
                  <Pressable
                    style={[styles.timeButton, { backgroundColor: colors.background, borderColor: colors.border }]}
                    onPress={() => { setEditingDay(day); setEditingField('open'); }}
                  >
                    <Text style={[styles.timeLabel, { color: colors.secondaryText }]}>Opens</Text>
                    <Text style={[styles.timeValue, { color: colors.text }]}>
                      {dayHours.openTime || '—'}
                    </Text>
                  </Pressable>

                  <Text style={[styles.timeSeparator, { color: colors.secondaryText }]}>to</Text>

                  <Pressable
                    style={[styles.timeButton, { backgroundColor: colors.background, borderColor: colors.border }]}
                    onPress={() => { setEditingDay(day); setEditingField('close'); }}
                  >
                    <Text style={[styles.timeLabel, { color: colors.secondaryText }]}>Closes</Text>
                    <Text style={[styles.timeValue, { color: colors.text }]}>
                      {dayHours.closeTime || '—'}
                    </Text>
                  </Pressable>
                </View>
              )}
            </View>
          );
        })}
      </ScrollView>

      {/* Time Picker Modal */}
      {editingDay !== null && editingField !== null && (
        <TimePickerModal
          visible={true}
          value={hours[editingDay][editingField === 'open' ? 'openTime' : 'closeTime'] || '09:00'}
          onConfirm={(time: string) => {
            updateTime(editingDay, editingField === 'open' ? 'openTime' : 'closeTime', time);
            setEditingDay(null);
            setEditingField(null);
          }}
          onCancel={() => {
            setEditingDay(null);
            setEditingField(null);
          }}
          title={`${DAY_SHORT[editingDay]} ${editingField === 'open' ? 'Opening' : 'Closing'} Time`}
          colors={colors}
        />
      )}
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
    padding: spacing.md,
    paddingBottom: spacing.xxl * 2,
  },
  saveButton: {
    ...typography.body,
    fontWeight: '600',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.md,
    gap: spacing.md,
  },
  headerIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerName: {
    ...typography.body,
    fontWeight: '600',
    flex: 1,
  },
  quickActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  quickAction: {
    flex: 1,
    padding: spacing.sm,
    borderRadius: borderRadius.md,
    alignItems: 'center',
  },
  quickActionText: {
    ...typography.caption,
    fontWeight: '600',
  },
  dayCard: {
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.sm,
  },
  dayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  dayToggle: {
    width: 36,
    height: 22,
    borderRadius: 11,
    padding: 2,
    justifyContent: 'center',
  },
  dayToggleKnob: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#fff',
  },
  dayName: {
    ...typography.body,
    fontWeight: '600',
    flex: 1,
  },
  closedLabel: {
    ...typography.caption,
    fontWeight: '600',
  },
  timesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.md,
    gap: spacing.sm,
  },
  timeButton: {
    flex: 1,
    padding: spacing.sm,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    alignItems: 'center',
  },
  timeLabel: {
    ...typography.caption,
    marginBottom: 2,
  },
  timeValue: {
    ...typography.body,
    fontWeight: '600',
  },
  timeSeparator: {
    ...typography.caption,
    paddingHorizontal: spacing.xs,
  },
});
