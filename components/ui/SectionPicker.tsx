import React, { useState } from 'react';
import { StyleSheet, Pressable, Modal, ScrollView } from 'react-native';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { View, Text } from '@/components/Themed';
import Colors from '@/constants/Colors';
import { spacing, borderRadius, typography } from '@/constants/Theme';
import { useColorScheme } from '@/components/useColorScheme';
import type { Section } from '@/types/models';

interface SectionPickerProps {
  sections: Section[];
  selectedSectionId: string;
  onSelectSection: (sectionId: string) => void;
  disabled?: boolean;
}

export function SectionPicker({
  sections,
  selectedSectionId,
  onSelectSection,
  disabled = false,
}: SectionPickerProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  const [showModal, setShowModal] = useState(false);

  const selectedSection = sections.find(s => s.id === selectedSectionId);

  const handleSelect = (sectionId: string) => {
    onSelectSection(sectionId);
    setShowModal(false);
  };

  return (
    <>
      <Pressable
        style={[
          styles.picker,
          {
            backgroundColor: colors.cardBackground,
            borderColor: colors.border,
          },
          disabled && styles.pickerDisabled,
        ]}
        onPress={() => !disabled && setShowModal(true)}
        disabled={disabled}
      >
        <View style={styles.pickerContent}>
          <View
            style={[
              styles.sectionDot,
              { backgroundColor: selectedSection?.color || colors.primary },
            ]}
          />
          <Text style={[styles.pickerText, { color: colors.text }]}>
            {selectedSection?.name || 'Select Section'}
          </Text>
        </View>
        <FontAwesome
          name="chevron-down"
          size={12}
          color={colors.secondaryText}
        />
      </Pressable>

      <Modal visible={showModal} transparent animationType="fade">
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setShowModal(false)}
        >
          <View
            style={[styles.modalContent, { backgroundColor: colors.background }]}
            onStartShouldSetResponder={() => true}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                Select Section
              </Text>
              <Pressable onPress={() => setShowModal(false)} hitSlop={8}>
                <FontAwesome name="times" size={20} color={colors.secondaryText} />
              </Pressable>
            </View>

            <ScrollView style={styles.sectionList}>
              {sections.map(section => (
                <Pressable
                  key={section.id}
                  style={[
                    styles.sectionItem,
                    {
                      backgroundColor:
                        section.id === selectedSectionId
                          ? colors.primary + '15'
                          : 'transparent',
                    },
                  ]}
                  onPress={() => handleSelect(section.id)}
                >
                  <View
                    style={[
                      styles.sectionDot,
                      { backgroundColor: section.color || colors.primary },
                    ]}
                  />
                  <FontAwesome
                    name={(section.icon as any) || 'folder'}
                    size={16}
                    color={section.color || colors.primary}
                    style={styles.sectionIcon}
                  />
                  <Text
                    style={[
                      styles.sectionName,
                      { color: colors.text },
                      section.id === selectedSectionId && { fontWeight: '600' },
                    ]}
                  >
                    {section.name}
                  </Text>
                  {section.id === selectedSectionId && (
                    <FontAwesome name="check" size={16} color={colors.primary} />
                  )}
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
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
  },
  pickerText: {
    ...typography.body,
  },
  sectionDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    padding: spacing.lg,
  },
  modalContent: {
    width: '100%',
    maxHeight: '70%',
    borderRadius: borderRadius.lg,
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.05)',
  },
  modalTitle: {
    ...typography.h3,
  },
  sectionList: {
    maxHeight: 400,
  },
  sectionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    gap: spacing.sm,
  },
  sectionIcon: {
    width: 24,
    textAlign: 'center',
  },
  sectionName: {
    ...typography.body,
    flex: 1,
  },
});
