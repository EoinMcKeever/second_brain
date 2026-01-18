import React, { useEffect, useState } from 'react';
import { StyleSheet, ScrollView, Pressable, TextInput } from 'react-native';
import { Stack, router } from 'expo-router';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { View, Text } from '@/components/Themed';
import Colors from '@/constants/Colors';
import { spacing, borderRadius, typography } from '@/constants/Theme';
import { useColorScheme } from '@/components/useColorScheme';
import { useLocationsStore } from '@/stores/useLocationsStore';

export default function TravelTimesScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  const { locations, travelTimes, loadLocations, loadTravelTimes, setTravelTime } = useLocationsStore();

  // Local state for editing
  const [editingPair, setEditingPair] = useState<{ from: string; to: string } | null>(null);
  const [editValue, setEditValue] = useState('');

  useEffect(() => {
    loadLocations();
    loadTravelTimes();
  }, []);

  const getTravelTimeValue = (fromId: string, toId: string): number | null => {
    const time = travelTimes.find(
      t => t.fromLocationId === fromId && t.toLocationId === toId
    );
    return time?.travelMinutes ?? null;
  };

  const handleSaveTravelTime = async (fromId: string, toId: string) => {
    const minutes = parseInt(editValue);
    if (isNaN(minutes) || minutes < 0) {
      setEditingPair(null);
      setEditValue('');
      return;
    }

    try {
      await setTravelTime({
        fromLocationId: fromId,
        toLocationId: toId,
        travelMinutes: minutes,
        travelMode: 'driving',
      });
    } catch (error) {
      console.error('Failed to set travel time:', error);
    }

    setEditingPair(null);
    setEditValue('');
  };

  const startEditing = (fromId: string, toId: string) => {
    const currentValue = getTravelTimeValue(fromId, toId);
    setEditingPair({ from: fromId, to: toId });
    setEditValue(currentValue?.toString() || '');
  };

  // Create pairs of locations (excluding same location)
  const locationPairs: { from: typeof locations[0]; to: typeof locations[0] }[] = [];
  for (const from of locations) {
    for (const to of locations) {
      if (from.id !== to.id) {
        locationPairs.push({ from, to });
      }
    }
  }

  return (
    <>
      <Stack.Screen
        options={{
          title: 'Travel Times',
          headerLeft: () => (
            <Pressable onPress={() => router.back()} style={{ marginLeft: spacing.sm }}>
              <FontAwesome name="chevron-left" size={20} color={colors.primary} />
            </Pressable>
          ),
        }}
      />

      <ScrollView
        style={[styles.container, { backgroundColor: colors.background }]}
        contentContainerStyle={styles.content}
      >
        {/* Info */}
        <View style={[styles.infoCard, { backgroundColor: colors.cardBackground }]}>
          <FontAwesome name="car" size={16} color={colors.primary} />
          <Text style={[styles.infoText, { color: colors.secondaryText }]}>
            Set travel times between locations. The scheduler will use these to avoid scheduling tasks too close together at different locations.
          </Text>
        </View>

        {/* Travel Time Matrix */}
        {locationPairs.length === 0 ? (
          <View style={styles.emptyState}>
            <FontAwesome name="map-o" size={48} color={colors.secondaryText} />
            <Text style={[styles.emptyText, { color: colors.secondaryText }]}>
              Add at least 2 locations to set travel times
            </Text>
          </View>
        ) : (
          locationPairs.map(({ from, to }) => {
            const isEditing = editingPair?.from === from.id && editingPair?.to === to.id;
            const travelMinutes = getTravelTimeValue(from.id, to.id);

            return (
              <View
                key={`${from.id}-${to.id}`}
                style={[styles.pairCard, { backgroundColor: colors.cardBackground }]}
              >
                <View style={styles.pairLocations}>
                  <View style={styles.locationChip}>
                    <View style={[styles.locationDot, { backgroundColor: from.color || colors.primary }]} />
                    <Text style={[styles.locationChipText, { color: colors.text }]} numberOfLines={1}>
                      {from.name}
                    </Text>
                  </View>
                  <FontAwesome name="arrow-right" size={14} color={colors.secondaryText} />
                  <View style={styles.locationChip}>
                    <View style={[styles.locationDot, { backgroundColor: to.color || colors.primary }]} />
                    <Text style={[styles.locationChipText, { color: colors.text }]} numberOfLines={1}>
                      {to.name}
                    </Text>
                  </View>
                </View>

                {isEditing ? (
                  <View style={styles.editRow}>
                    <TextInput
                      style={[styles.timeInput, { backgroundColor: colors.background, color: colors.text, borderColor: colors.border }]}
                      value={editValue}
                      onChangeText={setEditValue}
                      placeholder="0"
                      placeholderTextColor={colors.placeholder}
                      keyboardType="number-pad"
                      autoFocus
                    />
                    <Text style={[styles.minutesLabel, { color: colors.secondaryText }]}>min</Text>
                    <Pressable
                      style={[styles.saveButton, { backgroundColor: colors.primary }]}
                      onPress={() => handleSaveTravelTime(from.id, to.id)}
                    >
                      <FontAwesome name="check" size={14} color="#fff" />
                    </Pressable>
                    <Pressable
                      style={styles.cancelButton}
                      onPress={() => { setEditingPair(null); setEditValue(''); }}
                    >
                      <FontAwesome name="times" size={14} color={colors.secondaryText} />
                    </Pressable>
                  </View>
                ) : (
                  <Pressable
                    style={styles.timeDisplay}
                    onPress={() => startEditing(from.id, to.id)}
                  >
                    {travelMinutes !== null ? (
                      <Text style={[styles.timeValue, { color: colors.text }]}>
                        {travelMinutes} min
                      </Text>
                    ) : (
                      <Text style={[styles.timeValue, { color: colors.placeholder }]}>
                        Set time
                      </Text>
                    )}
                    <FontAwesome name="pencil" size={12} color={colors.secondaryText} />
                  </Pressable>
                )}
              </View>
            );
          })
        )}

        {/* Hint */}
        {locationPairs.length > 0 && (
          <Text style={[styles.hint, { color: colors.secondaryText }]}>
            Tip: You can set different times for each direction if travel time differs (e.g., morning vs evening traffic).
          </Text>
        )}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: spacing.md,
    paddingBottom: spacing.xxl * 2,
  },
  infoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.lg,
    gap: spacing.sm,
  },
  infoText: {
    ...typography.caption,
    flex: 1,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xxl * 2,
    gap: spacing.md,
  },
  emptyText: {
    ...typography.body,
    textAlign: 'center',
  },
  pairCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.sm,
  },
  pairLocations: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flex: 1,
  },
  locationChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    maxWidth: 100,
  },
  locationDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  locationChipText: {
    ...typography.caption,
    fontWeight: '500',
  },
  timeDisplay: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
  },
  timeValue: {
    ...typography.body,
    fontWeight: '600',
  },
  editRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  timeInput: {
    width: 60,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    ...typography.body,
    textAlign: 'center',
  },
  minutesLabel: {
    ...typography.caption,
  },
  saveButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cancelButton: {
    width: 32,
    height: 32,
    justifyContent: 'center',
    alignItems: 'center',
  },
  hint: {
    ...typography.caption,
    fontStyle: 'italic',
    textAlign: 'center',
    marginTop: spacing.lg,
  },
});
