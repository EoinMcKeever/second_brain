import React, { useEffect, useState } from 'react';
import { StyleSheet, ScrollView, Pressable, TextInput, Modal } from 'react-native';
import { router } from 'expo-router';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { View, Text } from '@/components/Themed';
import Colors from '@/constants/Colors';
import { spacing, borderRadius, typography } from '@/constants/Theme';
import { useColorScheme } from '@/components/useColorScheme';
import { useDecksStore } from '@/stores/useDecksStore';

export default function LearnScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  const { decks, loadDecks, createDeck } = useDecksStore();
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newDeckTitle, setNewDeckTitle] = useState('');
  const [newDeckDescription, setNewDeckDescription] = useState('');

  useEffect(() => {
    loadDecks();
  }, []);

  const handleCreateDeck = async () => {
    if (!newDeckTitle.trim()) return;

    try {
      await createDeck({
        title: newDeckTitle.trim(),
        description: newDeckDescription.trim() || null,
      });
      setShowCreateModal(false);
      setNewDeckTitle('');
      setNewDeckDescription('');
    } catch (error) {
      console.error('Failed to create deck:', error);
    }
  };

  const totalDueCards = decks.reduce((sum, deck) => sum + deck.dueCards, 0);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Summary Card */}
      {totalDueCards > 0 && (
        <View style={[styles.summaryCard, { backgroundColor: colors.primary + '15' }]}>
          <FontAwesome name="graduation-cap" size={24} color={colors.primary} />
          <View style={styles.summaryText}>
            <Text style={[styles.summaryCount, { color: colors.primary }]}>{totalDueCards}</Text>
            <Text style={[styles.summaryLabel, { color: colors.primary }]}>cards due for review</Text>
          </View>
        </View>
      )}

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.content}>
        {decks.length === 0 ? (
          <View style={styles.emptyState}>
            <FontAwesome name="clone" size={48} color={colors.secondaryText} />
            <Text style={[styles.emptyText, { color: colors.secondaryText }]}>
              Create your first flashcard deck to start learning
            </Text>
          </View>
        ) : (
          decks.map(deck => (
            <Pressable
              key={deck.id}
              style={[styles.deckCard, { backgroundColor: colors.cardBackground }]}
              onPress={() => router.push(`/decks/${deck.id}` as any)}
            >
              <View style={styles.deckInfo}>
                <Text style={[styles.deckTitle, { color: colors.text }]}>
                  {deck.title}
                </Text>
                {deck.description && (
                  <Text style={[styles.deckDescription, { color: colors.secondaryText }]} numberOfLines={1}>
                    {deck.description}
                  </Text>
                )}
                <View style={styles.deckStats}>
                  <View style={styles.statItem}>
                    <FontAwesome name="clone" size={12} color={colors.secondaryText} />
                    <Text style={[styles.statText, { color: colors.secondaryText }]}>
                      {deck.totalCards} cards
                    </Text>
                  </View>
                  {deck.dueCards > 0 && (
                    <View style={[styles.dueBadge, { backgroundColor: colors.warning + '20' }]}>
                      <Text style={[styles.dueText, { color: colors.warning }]}>
                        {deck.dueCards} due
                      </Text>
                    </View>
                  )}
                </View>
              </View>
              <FontAwesome name="chevron-right" size={16} color={colors.secondaryText} />
            </Pressable>
          ))
        )}
      </ScrollView>

      {/* FAB */}
      <Pressable
        style={[styles.fab, { backgroundColor: colors.primary }]}
        onPress={() => setShowCreateModal(true)}
      >
        <FontAwesome name="plus" size={24} color="#fff" />
      </Pressable>

      {/* Create Deck Modal */}
      <Modal visible={showCreateModal} transparent animationType="slide">
        <Pressable style={styles.modalOverlay} onPress={() => setShowCreateModal(false)}>
          <View
            style={[styles.modalContent, { backgroundColor: colors.background }]}
            onStartShouldSetResponder={() => true}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>New Deck</Text>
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
              placeholder="Deck title"
              placeholderTextColor={colors.placeholder}
              value={newDeckTitle}
              onChangeText={setNewDeckTitle}
            />

            <TextInput
              style={[styles.input, styles.textArea, {
                backgroundColor: colors.cardBackground,
                color: colors.text,
                borderColor: colors.border,
              }]}
              placeholder="Description (optional)"
              placeholderTextColor={colors.placeholder}
              value={newDeckDescription}
              onChangeText={setNewDeckDescription}
              multiline
              numberOfLines={3}
            />

            <Pressable
              style={[styles.createButton, { backgroundColor: colors.primary }]}
              onPress={handleCreateDeck}
            >
              <Text style={styles.createButtonText}>Create Deck</Text>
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
  summaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    margin: spacing.md,
    padding: spacing.lg,
    borderRadius: borderRadius.lg,
    gap: spacing.md,
  },
  summaryText: {
    flex: 1,
  },
  summaryCount: {
    ...typography.h2,
  },
  summaryLabel: {
    ...typography.caption,
  },
  scrollView: {
    flex: 1,
  },
  content: {
    padding: spacing.md,
    paddingBottom: 100,
  },
  deckCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: borderRadius.lg,
    marginBottom: spacing.sm,
  },
  deckInfo: {
    flex: 1,
  },
  deckTitle: {
    ...typography.body,
    fontWeight: '600',
  },
  deckDescription: {
    ...typography.caption,
    marginTop: 2,
  },
  deckStats: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.sm,
    gap: spacing.md,
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  statText: {
    ...typography.caption,
  },
  dueBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
  },
  dueText: {
    ...typography.caption,
    fontWeight: '600',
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
    marginBottom: spacing.md,
    ...typography.body,
  },
  textArea: {
    height: 80,
    paddingTop: spacing.sm,
    textAlignVertical: 'top',
  },
  createButton: {
    height: 48,
    borderRadius: borderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: spacing.sm,
  },
  createButtonText: {
    color: '#fff',
    ...typography.body,
    fontWeight: '600',
  },
});
