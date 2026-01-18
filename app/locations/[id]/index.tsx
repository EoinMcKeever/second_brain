import React, { useEffect, useState } from 'react';
import { StyleSheet, ScrollView, Pressable, Alert, TextInput } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { View, Text } from '@/components/Themed';
import Colors from '@/constants/Colors';
import { spacing, borderRadius, typography } from '@/constants/Theme';
import { useColorScheme } from '@/components/useColorScheme';
import { useLocationsStore } from '@/stores/useLocationsStore';
import type { Location, VenueType } from '@/types/models';
import { venueHoursRepo } from '@/services/database/repos/venueHoursRepo';

const ICON_OPTIONS = ['home', 'building', 'briefcase', 'coffee', 'cutlery', 'shopping-cart', 'heartbeat', 'book', 'car', 'plane'];
const COLOR_OPTIONS = ['#4CAF50', '#2196F3', '#9C27B0', '#FF9800', '#E91E63', '#00BCD4', '#795548', '#607D8B', '#F44336', '#3F51B5'];
const VENUE_TYPES: { value: VenueType | null; label: string; description: string }[] = [
  { value: null, label: 'None', description: 'Not a training venue' },
  { value: 'gym', label: 'Gym', description: 'Has specific operating hours' },
  { value: 'studio', label: 'Studio', description: 'Has specific class times' },
  { value: 'outdoor', label: 'Outdoor', description: 'Running routes, parks, etc.' },
  { value: 'home', label: 'Home', description: 'Always available' },
];

export default function EditLocationScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  const { locations, updateLocation, deleteLocation, setDefaultLocation } = useLocationsStore();

  const [location, setLocation] = useState<Location | null>(null);
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [icon, setIcon] = useState('building');
  const [selectedColor, setSelectedColor] = useState('#2196F3');
  const [venueType, setVenueType] = useState<VenueType | null>(null);
  const [alwaysAvailable, setAlwaysAvailable] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);
  const [hoursFormatted, setHoursFormatted] = useState('');

  useEffect(() => {
    const loc = locations.find(l => l.id === id);
    if (loc) {
      setLocation(loc);
      setName(loc.name);
      setAddress(loc.address || '');
      setIcon(loc.icon || 'building');
      setSelectedColor(loc.color || '#2196F3');
      setVenueType(loc.venueType);
      setAlwaysAvailable(loc.alwaysAvailable);

      // Load formatted hours summary
      if (loc.venueType && !loc.alwaysAvailable) {
        venueHoursRepo.getFormattedHours(loc.id).then(formatted => {
          // Create a brief summary of hours
          const openDays = formatted.filter(f => !f.includes('Closed'));
          if (openDays.length === 0) {
            setHoursFormatted('No hours set');
          } else if (openDays.length === 7) {
            setHoursFormatted('Open every day');
          } else {
            setHoursFormatted(`Open ${openDays.length} days/week`);
          }
        });
      }
    }
  }, [id, locations]);

  useEffect(() => {
    if (!location) return;

    const changed =
      name !== location.name ||
      address !== (location.address || '') ||
      icon !== (location.icon || 'building') ||
      selectedColor !== (location.color || '#2196F3') ||
      venueType !== location.venueType ||
      alwaysAvailable !== location.alwaysAvailable;

    setHasChanges(changed);
  }, [name, address, icon, selectedColor, venueType, alwaysAvailable, location]);

  if (!location) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <Stack.Screen options={{ title: 'Not Found' }} />
        <View style={styles.loadingState}>
          <Text style={{ color: colors.secondaryText }}>Location not found</Text>
        </View>
      </View>
    );
  }

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert('Error', 'Location name is required');
      return;
    }

    try {
      await updateLocation(id!, {
        name: name.trim(),
        address: address.trim() || null,
        icon,
        color: selectedColor,
        venueType,
        alwaysAvailable,
      });

      setHasChanges(false);
      Alert.alert('Saved', 'Location updated successfully');
    } catch (error) {
      Alert.alert('Error', 'Failed to update location');
    }
  };

  const handleDelete = () => {
    Alert.alert(
      'Delete Location',
      `Are you sure you want to delete "${location.name}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              const success = await deleteLocation(id!);
              if (success) {
                router.back();
              } else {
                Alert.alert('Error', 'Cannot delete the only location');
              }
            } catch (error) {
              Alert.alert('Error', 'Failed to delete location');
            }
          },
        },
      ]
    );
  };

  const handleSetDefault = async () => {
    try {
      await setDefaultLocation(id!);
      Alert.alert('Success', `${location.name} is now the default location`);
    } catch (error) {
      Alert.alert('Error', 'Failed to set default location');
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

  return (
    <>
      <Stack.Screen
        options={{
          title: 'Edit Location',
          headerLeft: () => (
            <Pressable onPress={handleGoBack} style={{ marginLeft: spacing.sm }}>
              <FontAwesome name="chevron-left" size={20} color={colors.primary} />
            </Pressable>
          ),
          headerRight: () => (
            <View style={styles.headerRight}>
              <Pressable onPress={handleDelete} style={{ marginRight: spacing.md }}>
                <FontAwesome name="trash-o" size={20} color={colors.error} />
              </Pressable>
              <Pressable
                onPress={handleSave}
                disabled={!hasChanges}
                style={{ opacity: hasChanges ? 1 : 0.5 }}
              >
                <Text style={[styles.saveButton, { color: colors.primary }]}>Save</Text>
              </Pressable>
            </View>
          ),
        }}
      />

      <ScrollView
        style={[styles.container, { backgroundColor: colors.background }]}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {/* Preview */}
        <View style={[styles.preview, { backgroundColor: colors.cardBackground }]}>
          <View style={[styles.previewIcon, { backgroundColor: selectedColor + '20' }]}>
            <FontAwesome name={icon as any} size={32} color={selectedColor} />
          </View>
          <Text style={[styles.previewName, { color: colors.text }]}>{name || 'Location Name'}</Text>
          {location.isDefault && (
            <View style={[styles.defaultBadge, { backgroundColor: colors.success + '20' }]}>
              <FontAwesome name="star" size={10} color={colors.success} />
              <Text style={[styles.defaultBadgeText, { color: colors.success }]}>Default</Text>
            </View>
          )}
        </View>

        {/* Name */}
        <Text style={[styles.label, { color: colors.secondaryText }]}>Name</Text>
        <TextInput
          style={[styles.input, { backgroundColor: colors.cardBackground, color: colors.text, borderColor: colors.border }]}
          value={name}
          onChangeText={setName}
          placeholder="Location name"
          placeholderTextColor={colors.placeholder}
        />

        {/* Address */}
        <Text style={[styles.label, { color: colors.secondaryText }]}>Address</Text>
        <TextInput
          style={[styles.input, { backgroundColor: colors.cardBackground, color: colors.text, borderColor: colors.border }]}
          value={address}
          onChangeText={setAddress}
          placeholder="Street address (optional)"
          placeholderTextColor={colors.placeholder}
        />

        {/* Icon */}
        <Text style={[styles.label, { color: colors.secondaryText }]}>Icon</Text>
        <View style={styles.iconRow}>
          {ICON_OPTIONS.map(opt => (
            <Pressable
              key={opt}
              style={[
                styles.iconButton,
                { backgroundColor: colors.cardBackground, borderColor: colors.border },
                icon === opt && { backgroundColor: selectedColor + '20', borderColor: selectedColor },
              ]}
              onPress={() => setIcon(opt)}
            >
              <FontAwesome name={opt as any} size={18} color={icon === opt ? selectedColor : colors.secondaryText} />
            </Pressable>
          ))}
        </View>

        {/* Color */}
        <Text style={[styles.label, { color: colors.secondaryText }]}>Color</Text>
        <View style={styles.colorRow}>
          {COLOR_OPTIONS.map(color => (
            <Pressable
              key={color}
              style={[
                styles.colorButton,
                { backgroundColor: color },
                selectedColor === color && styles.colorButtonSelected,
              ]}
              onPress={() => setSelectedColor(color)}
            >
              {selectedColor === color && (
                <FontAwesome name="check" size={14} color="#fff" />
              )}
            </Pressable>
          ))}
        </View>

        {/* Venue Type */}
        <Text style={[styles.label, { color: colors.secondaryText }]}>Venue Type</Text>
        <Text style={[styles.labelHint, { color: colors.secondaryText }]}>
          Mark this as a training venue to track operating hours
        </Text>
        <View style={styles.venueTypeContainer}>
          {VENUE_TYPES.map(vt => (
            <Pressable
              key={vt.value ?? 'none'}
              style={[
                styles.venueTypeOption,
                { backgroundColor: colors.cardBackground, borderColor: colors.border },
                venueType === vt.value && { borderColor: colors.primary, backgroundColor: colors.primary + '10' },
              ]}
              onPress={() => {
                setVenueType(vt.value);
                if (vt.value === 'outdoor' || vt.value === 'home') {
                  setAlwaysAvailable(true);
                } else if (vt.value === null) {
                  setAlwaysAvailable(false);
                }
              }}
            >
              <Text style={[
                styles.venueTypeLabel,
                { color: venueType === vt.value ? colors.primary : colors.text }
              ]}>
                {vt.label}
              </Text>
              <Text style={[styles.venueTypeDesc, { color: colors.secondaryText }]}>
                {vt.description}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* Always Available Toggle */}
        {venueType && venueType !== 'outdoor' && venueType !== 'home' && (
          <Pressable
            style={[styles.toggleRow, { backgroundColor: colors.cardBackground }]}
            onPress={() => setAlwaysAvailable(!alwaysAvailable)}
          >
            <View style={styles.toggleInfo}>
              <Text style={[styles.toggleLabel, { color: colors.text }]}>Always Available</Text>
              <Text style={[styles.toggleDesc, { color: colors.secondaryText }]}>
                Skip operating hours (24/7 access)
              </Text>
            </View>
            <View style={[
              styles.toggleSwitch,
              { backgroundColor: alwaysAvailable ? colors.success : colors.border }
            ]}>
              <View style={[
                styles.toggleKnob,
                { transform: [{ translateX: alwaysAvailable ? 20 : 0 }] }
              ]} />
            </View>
          </Pressable>
        )}

        {/* Venue Hours Link */}
        {venueType && (venueType === 'gym' || venueType === 'studio') && !alwaysAvailable && (
          <Pressable
            style={[styles.hoursLink, { backgroundColor: colors.cardBackground }]}
            onPress={() => router.push(`/locations/${id}/hours` as any)}
          >
            <View style={styles.hoursLinkContent}>
              <FontAwesome name="clock-o" size={18} color={colors.primary} />
              <View style={styles.hoursLinkInfo}>
                <Text style={[styles.hoursLinkTitle, { color: colors.text }]}>Operating Hours</Text>
                <Text style={[styles.hoursLinkSubtitle, { color: colors.secondaryText }]} numberOfLines={1}>
                  {hoursFormatted || 'Not set - tap to add hours'}
                </Text>
              </View>
            </View>
            <FontAwesome name="chevron-right" size={14} color={colors.secondaryText} />
          </Pressable>
        )}

        {/* Set as Default */}
        {!location.isDefault && (
          <Pressable
            style={[styles.defaultButton, { backgroundColor: colors.cardBackground }]}
            onPress={handleSetDefault}
          >
            <FontAwesome name="star-o" size={18} color={colors.warning} />
            <Text style={[styles.defaultButtonText, { color: colors.text }]}>Set as Default Location</Text>
          </Pressable>
        )}

        {/* Meta Info */}
        <View style={[styles.metaCard, { backgroundColor: colors.cardBackground }]}>
          <View style={styles.metaRow}>
            <Text style={[styles.metaLabel, { color: colors.secondaryText }]}>Created</Text>
            <Text style={[styles.metaValue, { color: colors.text }]}>
              {new Date(location.createdAt).toLocaleDateString()}
            </Text>
          </View>
          <View style={styles.metaRow}>
            <Text style={[styles.metaLabel, { color: colors.secondaryText }]}>Last Updated</Text>
            <Text style={[styles.metaValue, { color: colors.text }]}>
              {new Date(location.updatedAt).toLocaleDateString()}
            </Text>
          </View>
        </View>
      </ScrollView>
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
    padding: spacing.lg,
    paddingBottom: spacing.xxl * 2,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  saveButton: {
    ...typography.body,
    fontWeight: '600',
  },
  preview: {
    alignItems: 'center',
    padding: spacing.xl,
    borderRadius: borderRadius.md,
    marginBottom: spacing.lg,
  },
  previewIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  previewName: {
    ...typography.body,
    fontWeight: '700',
    fontSize: 18,
  },
  defaultBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.sm,
    marginTop: spacing.sm,
  },
  defaultBadgeText: {
    ...typography.caption,
    fontWeight: '600',
  },
  label: {
    ...typography.caption,
    fontWeight: '600',
    marginBottom: spacing.xs,
    marginTop: spacing.md,
  },
  input: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    ...typography.body,
  },
  iconRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  iconButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  colorRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  colorButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  colorButtonSelected: {
    borderWidth: 3,
    borderColor: '#fff',
  },
  defaultButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginTop: spacing.xl,
  },
  defaultButtonText: {
    ...typography.body,
    fontWeight: '600',
  },
  metaCard: {
    marginTop: spacing.xl,
    padding: spacing.md,
    borderRadius: borderRadius.md,
    gap: spacing.sm,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  metaLabel: {
    ...typography.caption,
  },
  metaValue: {
    ...typography.caption,
    fontWeight: '500',
  },
  labelHint: {
    ...typography.caption,
    marginBottom: spacing.sm,
  },
  venueTypeContainer: {
    gap: spacing.sm,
  },
  venueTypeOption: {
    padding: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 1,
  },
  venueTypeLabel: {
    ...typography.body,
    fontWeight: '600',
  },
  venueTypeDesc: {
    ...typography.caption,
    marginTop: 2,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginTop: spacing.md,
  },
  toggleInfo: {
    flex: 1,
  },
  toggleLabel: {
    ...typography.body,
    fontWeight: '600',
  },
  toggleDesc: {
    ...typography.caption,
    marginTop: 2,
  },
  toggleSwitch: {
    width: 50,
    height: 30,
    borderRadius: 15,
    padding: 2,
    justifyContent: 'center',
  },
  toggleKnob: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#fff',
  },
  hoursLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginTop: spacing.md,
  },
  hoursLinkContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: spacing.md,
  },
  hoursLinkInfo: {
    flex: 1,
  },
  hoursLinkTitle: {
    ...typography.body,
    fontWeight: '600',
  },
  hoursLinkSubtitle: {
    ...typography.caption,
    marginTop: 2,
  },
});
