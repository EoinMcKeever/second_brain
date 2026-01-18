import React, { useState } from 'react';
import { StyleSheet, Pressable, Platform } from 'react-native';
import DateTimePickerModal from '@react-native-community/datetimepicker';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { View, Text } from '@/components/Themed';
import Colors from '@/constants/Colors';
import { spacing, borderRadius, typography } from '@/constants/Theme';
import { useColorScheme } from '@/components/useColorScheme';

interface TimePickerProps {
  value: string | null; // Time in "HH:MM" format
  onChange: (time: string | null) => void;
  label?: string;
  placeholder?: string;
  disabled?: boolean;
}

export function TimePicker({
  value,
  onChange,
  label,
  placeholder = 'Select time',
  disabled = false,
}: TimePickerProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  const [showPicker, setShowPicker] = useState(false);

  // Convert "HH:MM" string to Date object
  const timeToDate = (timeStr: string | null): Date => {
    const date = new Date();
    if (timeStr) {
      const [hours, minutes] = timeStr.split(':').map(Number);
      date.setHours(hours, minutes, 0, 0);
    }
    return date;
  };

  // Convert Date object to "HH:MM" string
  const dateToTime = (date: Date): string => {
    const hours = date.getHours().toString().padStart(2, '0');
    const minutes = date.getMinutes().toString().padStart(2, '0');
    return `${hours}:${minutes}`;
  };

  // Format time for display (e.g., "7:30 AM")
  const formatTime = (timeStr: string): string => {
    const [hours, minutes] = timeStr.split(':').map(Number);
    const date = new Date();
    date.setHours(hours, minutes);
    return date.toLocaleTimeString(undefined, {
      hour: 'numeric',
      minute: '2-digit',
    });
  };

  const handlePress = () => {
    if (disabled) return;
    setShowPicker(true);
  };

  const handleChange = (event: any, selectedDate?: Date) => {
    if (Platform.OS === 'android') {
      setShowPicker(false);
      if (event.type === 'dismissed') return;
    }

    if (selectedDate) {
      onChange(dateToTime(selectedDate));
      if (Platform.OS === 'ios') {
        // Keep picker open on iOS, user will press Done
      }
    }
  };

  const handleIOSConfirm = () => {
    setShowPicker(false);
  };

  const handleClear = () => {
    onChange(null);
  };

  return (
    <View style={styles.container}>
      {label && (
        <Text style={[styles.label, { color: colors.secondaryText }]}>
          {label}
        </Text>
      )}

      <Pressable
        style={[
          styles.picker,
          {
            backgroundColor: colors.cardBackground,
            borderColor: colors.border,
          },
          disabled && styles.pickerDisabled,
        ]}
        onPress={handlePress}
        disabled={disabled}
      >
        <View style={styles.pickerContent}>
          <FontAwesome
            name="clock-o"
            size={14}
            color={value ? colors.primary : colors.secondaryText}
          />
          <Text
            style={[
              styles.pickerText,
              { color: value ? colors.text : colors.placeholder },
            ]}
          >
            {value ? formatTime(value) : placeholder}
          </Text>
        </View>

        <View style={styles.actions}>
          {value && (
            <Pressable
              onPress={handleClear}
              hitSlop={8}
              style={styles.clearButton}
            >
              <FontAwesome name="times-circle" size={16} color={colors.secondaryText} />
            </Pressable>
          )}
          <FontAwesome
            name="chevron-down"
            size={12}
            color={colors.secondaryText}
          />
        </View>
      </Pressable>

      {/* Time Picker */}
      {showPicker && (
        Platform.OS === 'ios' ? (
          <View style={[styles.iosPickerContainer, { backgroundColor: colors.cardBackground }]}>
            <View style={styles.iosPickerHeader}>
              <Pressable onPress={() => setShowPicker(false)}>
                <Text style={[styles.iosButton, { color: colors.error }]}>Cancel</Text>
              </Pressable>
              <Text style={[styles.iosTitle, { color: colors.text }]}>Select Time</Text>
              <Pressable onPress={handleIOSConfirm}>
                <Text style={[styles.iosButton, { color: colors.primary }]}>Done</Text>
              </Pressable>
            </View>
            <DateTimePickerModal
              value={timeToDate(value)}
              mode="time"
              display="spinner"
              onChange={handleChange}
            />
          </View>
        ) : (
          <DateTimePickerModal
            value={timeToDate(value)}
            mode="time"
            display="default"
            onChange={handleChange}
          />
        )
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.xs,
  },
  label: {
    ...typography.caption,
    marginBottom: spacing.xs,
  },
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
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  clearButton: {
    padding: spacing.xs,
  },
  iosPickerContainer: {
    marginTop: spacing.sm,
    borderRadius: borderRadius.md,
    overflow: 'hidden',
  },
  iosPickerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.1)',
  },
  iosTitle: {
    ...typography.body,
    fontWeight: '600',
  },
  iosButton: {
    ...typography.body,
    fontWeight: '500',
  },
});
