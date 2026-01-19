import React, { useEffect, useState } from 'react';
import { StyleSheet, ScrollView, Pressable, TextInput, Modal } from 'react-native';
import { router } from 'expo-router';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { View, Text } from '@/components/Themed';
import Colors from '@/constants/Colors';
import { spacing, borderRadius, typography } from '@/constants/Theme';
import { useColorScheme } from '@/components/useColorScheme';
import { useSectionsStore } from '@/stores/useSectionsStore';
import type { Section } from '@/types/models';

const SECTION_COLORS = [
  '#6B8EC9', '#86BCAA', '#E8C468', '#D97066', '#B4A7D6',
  '#98C9D9', '#D4A5A5', '#B8C9A1', '#F4C7A6', '#9CA3AF',
];

const SECTION_ICONS: React.ComponentProps<typeof FontAwesome>['name'][] = [
  'folder', 'star', 'heart', 'briefcase', 'home',
  'book', 'graduation-cap', 'rocket', 'flag', 'trophy',
];

export default function SectionsScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  const { sections, loadSections, createSection } = useSectionsStore();
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newSectionName, setNewSectionName] = useState('');
  const [newSectionColor, setNewSectionColor] = useState(SECTION_COLORS[0]);
  const [newSectionIcon, setNewSectionIcon] = useState<React.ComponentProps<typeof FontAwesome>['name']>('folder');

  useEffect(() => {
    loadSections();
  }, []);

  const handleCreateSection = async () => {
    if (!newSectionName.trim()) return;

    try {
      await createSection({
        name: newSectionName.trim(),
        color: newSectionColor,
        icon: newSectionIcon,
        orderIndex: sections.length,
      });
      setShowCreateModal(false);
      setNewSectionName('');
      setNewSectionColor(SECTION_COLORS[0]);
      setNewSectionIcon('folder');
    } catch (error) {
      console.error('Failed to create section:', error);
    }
  };

  const navigateToSection = (section: Section) => {
    router.push(`/sections/${section.id}`);
  };

  // Filter out system sections from the list (they can't be edited)
  const userSections = sections.filter(s => !s.isSystem);
  const inboxSection = sections.find(s => s.systemKey === 'INBOX');

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.content}>
        {/* Inbox Section (always first) */}
        {inboxSection && (
          <Pressable
            style={[styles.sectionCard, { backgroundColor: colors.cardBackground }]}
            onPress={() => navigateToSection(inboxSection)}
          >
            <View style={[styles.sectionIcon, { backgroundColor: (inboxSection.color || colors.primary) + '20' }]}>
              <FontAwesome
                name={(inboxSection.icon as any) || 'inbox'}
                size={24}
                color={inboxSection.color || colors.primary}
              />
            </View>
            <View style={styles.sectionInfo}>
              <Text style={[styles.sectionName, { color: colors.text }]}>
                {inboxSection.name}
              </Text>
              <Text style={[styles.sectionMeta, { color: colors.secondaryText }]}>
                System section
              </Text>
            </View>
            <FontAwesome name="chevron-right" size={16} color={colors.secondaryText} />
          </Pressable>
        )}

        {/* User Sections */}
        {userSections.map(section => (
          <Pressable
            key={section.id}
            style={[styles.sectionCard, { backgroundColor: colors.cardBackground }]}
            onPress={() => navigateToSection(section)}
          >
            <View style={[styles.sectionIcon, { backgroundColor: (section.color || colors.primary) + '20' }]}>
              <FontAwesome
                name={(section.icon as any) || 'folder'}
                size={24}
                color={section.color || colors.primary}
              />
            </View>
            <View style={styles.sectionInfo}>
              <Text style={[styles.sectionName, { color: colors.text }]}>
                {section.name}
              </Text>
            </View>
            <FontAwesome name="chevron-right" size={16} color={colors.secondaryText} />
          </Pressable>
        ))}

        {/* Empty State */}
        {userSections.length === 0 && (
          <View style={styles.emptyState}>
            <FontAwesome name="folder-open-o" size={48} color={colors.secondaryText} />
            <Text style={[styles.emptyText, { color: colors.secondaryText }]}>
              Create sections to organize your goals, tasks, notes, and events
            </Text>
          </View>
        )}
      </ScrollView>

      {/* FAB */}
      <Pressable
        style={[styles.fab, { backgroundColor: colors.primary }]}
        onPress={() => setShowCreateModal(true)}
      >
        <FontAwesome name="plus" size={24} color="#fff" />
      </Pressable>

      {/* Create Section Modal */}
      <Modal visible={showCreateModal} transparent animationType="slide">
        <Pressable style={styles.modalOverlay} onPress={() => setShowCreateModal(false)}>
          <View
            style={[styles.modalContent, { backgroundColor: colors.background }]}
            onStartShouldSetResponder={() => true}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>New Section</Text>
              <Pressable onPress={() => setShowCreateModal(false)} hitSlop={8}>
                <FontAwesome name="times" size={24} color={colors.secondaryText} />
              </Pressable>
            </View>

            <TextInput
              style={[styles.input, {
                backgroundColor: colors.cardBackground,
                color: colors.text,
                borderColor: colors.border,
              }]}
              placeholder="Section name"
              placeholderTextColor={colors.placeholder}
              value={newSectionName}
              onChangeText={setNewSectionName}
            />

            <Text style={[styles.label, { color: colors.secondaryText }]}>COLOR</Text>
            <View style={styles.colorRow}>
              {SECTION_COLORS.map(color => (
                <Pressable
                  key={color}
                  style={[
                    styles.colorOption,
                    { backgroundColor: color },
                    newSectionColor === color && styles.colorSelected,
                  ]}
                  onPress={() => setNewSectionColor(color)}
                />
              ))}
            </View>

            <Text style={[styles.label, { color: colors.secondaryText }]}>ICON</Text>
            <View style={styles.iconRow}>
              {SECTION_ICONS.map(icon => (
                <Pressable
                  key={icon}
                  style={[
                    styles.iconOption,
                    { backgroundColor: colors.cardBackground },
                    newSectionIcon === icon && { backgroundColor: newSectionColor + '30' },
                  ]}
                  onPress={() => setNewSectionIcon(icon)}
                >
                  <FontAwesome
                    name={icon}
                    size={20}
                    color={newSectionIcon === icon ? newSectionColor : colors.secondaryText}
                  />
                </Pressable>
              ))}
            </View>

            <Pressable
              style={[styles.createButton, { backgroundColor: colors.primary }]}
              onPress={handleCreateSection}
            >
              <Text style={styles.createButtonText}>Create Section</Text>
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
  scrollView: {
    flex: 1,
  },
  content: {
    padding: spacing.md,
    paddingBottom: 100,
  },
  sectionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: borderRadius.lg,
    marginBottom: spacing.sm,
  },
  sectionIcon: {
    width: 48,
    height: 48,
    borderRadius: borderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  sectionInfo: {
    flex: 1,
  },
  sectionName: {
    ...typography.body,
    fontWeight: '600',
  },
  sectionMeta: {
    ...typography.caption,
    marginTop: 2,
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
    paddingHorizontal: spacing.xl,
  },
  fab: {
    position: 'absolute',
    bottom: spacing.xl,
    right: spacing.xl,
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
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
  input: {
    height: 48,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    marginBottom: spacing.lg,
    ...typography.body,
  },
  label: {
    ...typography.caption,
    fontWeight: '600',
    letterSpacing: 1,
    marginBottom: spacing.sm,
  },
  colorRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  colorOption: {
    width: 36,
    height: 36,
    borderRadius: 18,
  },
  colorSelected: {
    borderWidth: 3,
    borderColor: '#fff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.3,
    shadowRadius: 2,
  },
  iconRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginBottom: spacing.xl,
  },
  iconOption: {
    width: 44,
    height: 44,
    borderRadius: borderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  createButton: {
    height: 48,
    borderRadius: borderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  createButtonText: {
    color: '#fff',
    ...typography.body,
    fontWeight: '600',
  },
});
