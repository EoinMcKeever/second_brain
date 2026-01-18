import React, { useEffect, useState } from 'react';
import { StyleSheet, ScrollView, Pressable, Alert, TextInput } from 'react-native';
import { Stack, router } from 'expo-router';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { View, Text } from '@/components/Themed';
import Colors from '@/constants/Colors';
import { spacing, borderRadius, typography } from '@/constants/Theme';
import { useColorScheme } from '@/components/useColorScheme';
import { useLocationsStore } from '@/stores/useLocationsStore';

const ICON_OPTIONS = ['home', 'building', 'briefcase', 'coffee', 'cutlery', 'shopping-cart', 'heartbeat', 'book', 'car', 'plane'];
const COLOR_OPTIONS = ['#4CAF50', '#2196F3', '#9C27B0', '#FF9800', '#E91E63', '#00BCD4', '#795548', '#607D8B', '#F44336', '#3F51B5'];

export default function LocationsScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  const { locations, loadLocations, createLocation, deleteLocation, setDefaultLocation } = useLocationsStore();

  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newAddress, setNewAddress] = useState('');
  const [newIcon, setNewIcon] = useState('building');
  const [newColor, setNewColor] = useState('#2196F3');

  useEffect(() => {
    loadLocations();
  }, []);

  const handleAddLocation = async () => {
    if (!newName.trim()) {
      Alert.alert('Error', 'Please enter a location name');
      return;
    }

    try {
      await createLocation({
        name: newName.trim(),
        address: newAddress.trim() || null,
        latitude: null,
        longitude: null,
        icon: newIcon,
        color: newColor,
        isDefault: false,
        sortIndex: locations.length,
        venueType: null,
        alwaysAvailable: false,
      });

      // Reset form
      setNewName('');
      setNewAddress('');
      setNewIcon('building');
      setNewColor('#2196F3');
      setShowAddForm(false);
    } catch (error) {
      Alert.alert('Error', 'Failed to create location');
    }
  };

  const handleDeleteLocation = (id: string, name: string) => {
    Alert.alert(
      'Delete Location',
      `Are you sure you want to delete "${name}"? Tasks using this location will be updated.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              const success = await deleteLocation(id);
              if (!success) {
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

  const handleSetDefault = async (id: string) => {
    try {
      await setDefaultLocation(id);
    } catch (error) {
      Alert.alert('Error', 'Failed to set default location');
    }
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: 'Locations',
          headerLeft: () => (
            <Pressable onPress={() => router.back()} style={{ marginLeft: spacing.sm }}>
              <FontAwesome name="chevron-left" size={20} color={colors.primary} />
            </Pressable>
          ),
          headerRight: () => (
            <Pressable
              onPress={() => setShowAddForm(!showAddForm)}
              style={{ marginRight: spacing.sm }}
            >
              <FontAwesome
                name={showAddForm ? 'times' : 'plus'}
                size={20}
                color={colors.primary}
              />
            </Pressable>
          ),
        }}
      />

      <ScrollView
        style={[styles.container, { backgroundColor: colors.background }]}
        contentContainerStyle={styles.content}
      >
        {/* Add Form */}
        {showAddForm && (
          <View style={[styles.addForm, { backgroundColor: colors.cardBackground }]}>
            <Text style={[styles.formLabel, { color: colors.secondaryText }]}>Name</Text>
            <TextInput
              style={[styles.input, { backgroundColor: colors.background, color: colors.text, borderColor: colors.border }]}
              value={newName}
              onChangeText={setNewName}
              placeholder="e.g., Office, Gym, Coffee Shop"
              placeholderTextColor={colors.placeholder}
            />

            <Text style={[styles.formLabel, { color: colors.secondaryText }]}>Address (optional)</Text>
            <TextInput
              style={[styles.input, { backgroundColor: colors.background, color: colors.text, borderColor: colors.border }]}
              value={newAddress}
              onChangeText={setNewAddress}
              placeholder="123 Main Street"
              placeholderTextColor={colors.placeholder}
            />

            <Text style={[styles.formLabel, { color: colors.secondaryText }]}>Icon</Text>
            <View style={styles.iconRow}>
              {ICON_OPTIONS.map(icon => (
                <Pressable
                  key={icon}
                  style={[
                    styles.iconButton,
                    { backgroundColor: colors.background, borderColor: colors.border },
                    newIcon === icon && { backgroundColor: newColor + '20', borderColor: newColor },
                  ]}
                  onPress={() => setNewIcon(icon)}
                >
                  <FontAwesome name={icon as any} size={18} color={newIcon === icon ? newColor : colors.secondaryText} />
                </Pressable>
              ))}
            </View>

            <Text style={[styles.formLabel, { color: colors.secondaryText }]}>Color</Text>
            <View style={styles.colorRow}>
              {COLOR_OPTIONS.map(color => (
                <Pressable
                  key={color}
                  style={[
                    styles.colorButton,
                    { backgroundColor: color },
                    newColor === color && styles.colorButtonSelected,
                  ]}
                  onPress={() => setNewColor(color)}
                >
                  {newColor === color && (
                    <FontAwesome name="check" size={14} color="#fff" />
                  )}
                </Pressable>
              ))}
            </View>

            <Pressable
              style={[styles.addButton, { backgroundColor: colors.primary }]}
              onPress={handleAddLocation}
            >
              <Text style={styles.addButtonText}>Add Location</Text>
            </Pressable>
          </View>
        )}

        {/* Info */}
        <View style={[styles.infoCard, { backgroundColor: colors.cardBackground }]}>
          <FontAwesome name="info-circle" size={16} color={colors.primary} />
          <Text style={[styles.infoText, { color: colors.secondaryText }]}>
            Locations help the scheduler group tasks and calculate travel time between places.
          </Text>
        </View>

        {/* Locations List */}
        {locations.length === 0 ? (
          <View style={styles.emptyState}>
            <FontAwesome name="map-marker" size={48} color={colors.secondaryText} />
            <Text style={[styles.emptyText, { color: colors.secondaryText }]}>
              No locations yet
            </Text>
            <Text style={[styles.emptySubtext, { color: colors.secondaryText }]}>
              Tap + to add your first location
            </Text>
          </View>
        ) : (
          locations.map(location => (
            <View key={location.id} style={[styles.locationCard, { backgroundColor: colors.cardBackground }]}>
              <View style={[styles.locationIcon, { backgroundColor: (location.color || colors.primary) + '20' }]}>
                <FontAwesome name={(location.icon as any) || 'map-marker'} size={20} color={location.color || colors.primary} />
              </View>

              <View style={styles.locationInfo}>
                <View style={styles.locationHeader}>
                  <Text style={[styles.locationName, { color: colors.text }]}>{location.name}</Text>
                  {location.isDefault && (
                    <View style={[styles.defaultBadge, { backgroundColor: colors.success + '20' }]}>
                      <Text style={[styles.defaultBadgeText, { color: colors.success }]}>Default</Text>
                    </View>
                  )}
                </View>
                {location.address && (
                  <Text style={[styles.locationAddress, { color: colors.secondaryText }]} numberOfLines={1}>
                    {location.address}
                  </Text>
                )}
              </View>

              <View style={styles.locationActions}>
                {!location.isDefault && (
                  <Pressable
                    style={styles.actionButton}
                    onPress={() => handleSetDefault(location.id)}
                  >
                    <FontAwesome name="star-o" size={18} color={colors.warning} />
                  </Pressable>
                )}
                <Pressable
                  style={styles.actionButton}
                  onPress={() => router.push(`/locations/${location.id}` as any)}
                >
                  <FontAwesome name="pencil" size={18} color={colors.primary} />
                </Pressable>
                <Pressable
                  style={styles.actionButton}
                  onPress={() => handleDeleteLocation(location.id, location.name)}
                >
                  <FontAwesome name="trash-o" size={18} color={colors.error} />
                </Pressable>
              </View>
            </View>
          ))
        )}

        {/* Travel Times Link */}
        {locations.length > 1 && (
          <Pressable
            style={[styles.travelTimesCard, { backgroundColor: colors.cardBackground }]}
            onPress={() => router.push('/locations/travel-times' as any)}
          >
            <FontAwesome name="car" size={20} color={colors.primary} />
            <View style={styles.travelTimesInfo}>
              <Text style={[styles.travelTimesTitle, { color: colors.text }]}>Travel Times</Text>
              <Text style={[styles.travelTimesSubtitle, { color: colors.secondaryText }]}>
                Set commute times between locations
              </Text>
            </View>
            <FontAwesome name="chevron-right" size={16} color={colors.secondaryText} />
          </Pressable>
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
  addForm: {
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.lg,
  },
  formLabel: {
    ...typography.caption,
    fontWeight: '600',
    marginBottom: spacing.xs,
    marginTop: spacing.sm,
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
    width: 44,
    height: 44,
    borderRadius: 22,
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
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  colorButtonSelected: {
    borderWidth: 3,
    borderColor: '#fff',
  },
  addButton: {
    marginTop: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
    alignItems: 'center',
  },
  addButtonText: {
    ...typography.body,
    color: '#fff',
    fontWeight: '600',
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
    fontWeight: '600',
  },
  emptySubtext: {
    ...typography.caption,
  },
  locationCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.sm,
    gap: spacing.md,
  },
  locationIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  locationInfo: {
    flex: 1,
  },
  locationHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  locationName: {
    ...typography.body,
    fontWeight: '600',
  },
  locationAddress: {
    ...typography.caption,
    marginTop: 2,
  },
  defaultBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
  },
  defaultBadgeText: {
    ...typography.caption,
    fontSize: 10,
    fontWeight: '600',
  },
  locationActions: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  actionButton: {
    padding: spacing.sm,
  },
  travelTimesCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginTop: spacing.lg,
    gap: spacing.md,
  },
  travelTimesInfo: {
    flex: 1,
  },
  travelTimesTitle: {
    ...typography.body,
    fontWeight: '600',
  },
  travelTimesSubtitle: {
    ...typography.caption,
    marginTop: 2,
  },
});
