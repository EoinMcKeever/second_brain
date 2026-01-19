import React, { useState } from 'react';
import { StyleSheet, Pressable, Platform } from 'react-native';
import DateTimePickerModal from '@react-native-community/datetimepicker';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { View, Text } from '@/components/Themed';
import Colors from '@/constants/Colors';
import { spacing, borderRadius, typography } from '@/constants/Theme';
import { useColorScheme } from '@/components/useColorScheme';

interface DateTimePickerProps {
  value: Date | null;
  onChange: (date: Date | null) => void;
  label?: string;
  placeholder?: string;
  disabled?: boolean;
  minimumDate?: Date;
}

export function DateTimePicker({
  value,
  onChange,
  label,
  placeholder = 'Select date & time',
  disabled = false,
  minimumDate,
}: DateTimePickerProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [tempDate, setTempDate] = useState<Date | null>(null);

  const formatDateTime = (date: Date): string => {
    const dateStr = date.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
    const timeStr = date.toLocaleTimeString(undefined, {
      hour: 'numeric',
      minute: '2-digit',
    });
    return `${dateStr} at ${timeStr}`;
  };

  const handlePress = () => {
    if (disabled) return;
    setTempDate(value || new Date());
    setShowDatePicker(true);
  };

  const handleDateChange = (event: any, selectedDate?: Date) => {
    if (Platform.OS === 'android') {
      setShowDatePicker(false);
      if (event.type === 'dismissed') return;
    }

    if (selectedDate) {
      setTempDate(selectedDate);
      if (Platform.OS === 'android') {
        // On Android, show time picker after date is selected
        setShowTimePicker(true);
      }
    }
  };

  const handleTimeChange = (event: any, selectedTime?: Date) => {
    if (Platform.OS === 'android') {
      setShowTimePicker(false);
      if (event.type === 'dismissed') return;
    }

    if (selectedTime && tempDate) {
      const finalDate = new Date(tempDate);
      finalDate.setHours(selectedTime.getHours());
      finalDate.setMinutes(selectedTime.getMinutes());
      onChange(finalDate);
      setTempDate(null);
    }
  };

  const handleIOSConfirm = () => {
    if (tempDate) {
      onChange(tempDate);
    }
    setShowDatePicker(false);
    setShowTimePicker(false);
    setTempDate(null);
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
            name="calendar"
            size={14}
            color={value ? colors.primary : colors.secondaryText}
          />
          <Text
            style={[
              styles.pickerText,
              { color: value ? colors.text : colors.placeholder },
            ]}
          >
            {value ? formatDateTime(value) : placeholder}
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

      {/* Date Picker */}
      {showDatePicker && (
        Platform.OS === 'ios' ? (
          <View style={[styles.iosPickerContainer, { backgroundColor: colors.cardBackground }]}>
            <View style={styles.iosPickerHeader}>
              <Pressable onPress={() => { setShowDatePicker(false); setTempDate(null); }}>
                <Text style={[styles.iosButton, { color: colors.error }]}>Cancel</Text>
              </Pressable>
              <Text style={[styles.iosTitle, { color: colors.text }]}>Select Date & Time</Text>
              <Pressable onPress={handleIOSConfirm}>
                <Text style={[styles.iosButton, { color: colors.primary }]}>Done</Text>
              </Pressable>
            </View>
            <DateTimePickerModal
              value={tempDate || new Date()}
              mode="datetime"
              display="spinner"
              onChange={(event, date) => {
                if (date) setTempDate(date);
              }}
              minimumDate={minimumDate}
            />
          </View>
        ) : (
          <DateTimePickerModal
            value={tempDate || new Date()}
            mode="date"
            display="default"
            onChange={handleDateChange}
            minimumDate={minimumDate}
          />
        )
      )}

      {/* Time Picker (Android only - after date selection) */}
      {showTimePicker && Platform.OS === 'android' && (
        <DateTimePickerModal
          value={tempDate || new Date()}
          mode="time"
          display="default"
          onChange={handleTimeChange}
        />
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
