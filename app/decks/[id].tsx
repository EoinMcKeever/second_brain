import React, { useEffect, useState } from 'react';
import {
  StyleSheet,
  ScrollView,
  Pressable,
  Alert,
  Modal,
  TextInput,
} from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { View, Text } from '@/components/Themed';
import Colors from '@/constants/Colors';
import { spacing, borderRadius, typography } from '@/constants/Theme';
import { useColorScheme } from '@/components/useColorScheme';
import { useDecksStore } from '@/stores/useDecksStore';
import { useCardsStore } from '@/stores/useCardsStore';
import type { Card } from '@/types/models';

export default function DeckDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newCardFront, setNewCardFront] = useState('');
  const [newCardBack, setNewCardBack] = useState('');
  const [editingCard, setEditingCard] = useState<Card | null>(null);

  const { getDeckById, loadDecks, deleteDeck, refreshDeckCounts } = useDecksStore();
  const { cardsByDeck, loadCardsForDeck, createCard, deleteCard, updateCard, loadDueCards, dueCards } = useCardsStore();

  const deck = getDeckById(id!);
  const cards = cardsByDeck[id!] || [];
  const deckDueCards = dueCards.filter(c => c.deckId === id);

  useEffect(() => {
    if (id) {
      loadDecks();
      loadCardsForDeck(id);
      loadDueCards(id);
    }
  }, [id]);

  if (!deck) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <Stack.Screen options={{ title: 'Loading...' }} />
        <View style={styles.loadingState}>
          <Text style={{ color: colors.secondaryText }}>Loading deck...</Text>
        </View>
      </View>
    );
  }

  const handleDeleteDeck = () => {
    Alert.alert(
      'Delete Deck',
      `Are you sure you want to delete "${deck.title}"? All cards will be deleted.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteDeck(id!);
              router.back();
            } catch (error) {
              Alert.alert('Error', 'Failed to delete deck');
            }
          },
        },
      ]
    );
  };

  const handleCreateCard = async () => {
    if (!newCardFront.trim() || !newCardBack.trim()) return;

    try {
      await createCard({
        deckId: id!,
        front: newCardFront.trim(),
        back: newCardBack.trim(),
      });
      setShowCreateModal(false);
      setNewCardFront('');
      setNewCardBack('');
      loadCardsForDeck(id!);
      refreshDeckCounts();
    } catch (error) {
      Alert.alert('Error', 'Failed to create card');
    }
  };

  const handleEditCard = async () => {
    if (!editingCard || !newCardFront.trim() || !newCardBack.trim()) return;

    try {
      await updateCard(editingCard.id, {
        front: newCardFront.trim(),
        back: newCardBack.trim(),
      });
      setEditingCard(null);
      setShowCreateModal(false);
      setNewCardFront('');
      setNewCardBack('');
      loadCardsForDeck(id!);
    } catch (error) {
      Alert.alert('Error', 'Failed to update card');
    }
  };

  const handleDeleteCard = (card: Card) => {
    Alert.alert('Delete Card', 'Delete this card?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteCard(card.id);
          loadCardsForDeck(id!);
          refreshDeckCounts();
        },
      },
    ]);
  };

  const openEditModal = (card: Card) => {
    setEditingCard(card);
    setNewCardFront(card.front);
    setNewCardBack(card.back);
    setShowCreateModal(true);
  };

  const closeModal = () => {
    setShowCreateModal(false);
    setEditingCard(null);
    setNewCardFront('');
    setNewCardBack('');
  };

  const startReview = () => {
    router.push(`/decks/${id}/review` as any);
  };

  const formatDueDate = (isoDate: string): string => {
    const date = new Date(isoDate);
    const now = new Date();
    if (date <= now) {
      return 'Due now';
    }
    const diff = date.getTime() - now.getTime();
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    if (days === 0) {
      const hours = Math.floor(diff / (1000 * 60 * 60));
      return `Due in ${hours}h`;
    }
    return `Due in ${days}d`;
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: deck.title,
          headerRight: () => (
            <Pressable onPress={handleDeleteDeck} style={{ marginRight: spacing.sm }}>
              <FontAwesome name="trash-o" size={20} color={colors.error} />
            </Pressable>
          ),
        }}
      />

      <View style={[styles.container, { backgroundColor: colors.background }]}>
        {/* Deck Header */}
        <View style={[styles.header, { backgroundColor: colors.cardBackground }]}>
          <View style={[styles.iconContainer, { backgroundColor: colors.primary + '20' }]}>
            <FontAwesome name="clone" size={32} color={colors.primary} />
          </View>
          <View style={styles.headerInfo}>
            <Text style={[styles.deckTitle, { color: colors.text }]}>{deck.title}</Text>
            {deck.description && (
              <Text style={[styles.deckDescription, { color: colors.secondaryText }]}>
                {deck.description}
              </Text>
            )}
            <View style={styles.statsRow}>
              <View style={styles.stat}>
                <FontAwesome name="clone" size={12} color={colors.secondaryText} />
                <Text style={[styles.statText, { color: colors.secondaryText }]}>
                  {cards.length} cards
                </Text>
              </View>
              {deckDueCards.length > 0 && (
                <View style={[styles.dueBadge, { backgroundColor: colors.warning + '20' }]}>
                  <Text style={[styles.dueText, { color: colors.warning }]}>
                    {deckDueCards.length} due
                  </Text>
                </View>
              )}
            </View>
          </View>
        </View>

        {/* Action Buttons */}
        <View style={styles.actions}>
          <Pressable
            style={[
              styles.actionButton,
              { backgroundColor: deckDueCards.length > 0 ? colors.primary : colors.border },
            ]}
            onPress={startReview}
            disabled={deckDueCards.length === 0}
          >
            <FontAwesome
              name="play"
              size={16}
              color={deckDueCards.length > 0 ? '#fff' : colors.secondaryText}
            />
            <Text
              style={[
                styles.actionButtonText,
                { color: deckDueCards.length > 0 ? '#fff' : colors.secondaryText },
              ]}
            >
              Start Review ({deckDueCards.length})
            </Text>
          </Pressable>

          <Pressable
            style={[styles.actionButton, styles.secondaryButton, { borderColor: colors.border }]}
            onPress={() => Alert.alert('Coming Soon', 'AI card generation will be added later')}
          >
            <FontAwesome name="magic" size={16} color={colors.primary} />
            <Text style={[styles.actionButtonText, { color: colors.primary }]}>
              Generate Cards
            </Text>
          </Pressable>
        </View>

        {/* Cards List */}
        <Text style={[styles.sectionTitle, { color: colors.secondaryText }]}>
          CARDS ({cards.length})
        </Text>

        <ScrollView style={styles.scrollView} contentContainerStyle={styles.content}>
          {cards.length === 0 ? (
            <View style={styles.emptyState}>
              <FontAwesome name="clone" size={48} color={colors.secondaryText} />
              <Text style={[styles.emptyText, { color: colors.secondaryText }]}>
                No cards yet. Add your first flashcard!
              </Text>
            </View>
          ) : (
            cards.map(card => (
              <Pressable
                key={card.id}
                style={[styles.cardItem, { backgroundColor: colors.cardBackground }]}
                onPress={() => openEditModal(card)}
              >
                <View style={styles.cardContent}>
                  <View style={styles.cardSide}>
                    <Text style={[styles.cardLabel, { color: colors.secondaryText }]}>Front</Text>
                    <Text style={[styles.cardText, { color: colors.text }]} numberOfLines={2}>
                      {card.front}
                    </Text>
                  </View>
                  <View style={[styles.divider, { backgroundColor: colors.border }]} />
                  <View style={styles.cardSide}>
                    <Text style={[styles.cardLabel, { color: colors.secondaryText }]}>Back</Text>
                    <Text style={[styles.cardText, { color: colors.text }]} numberOfLines={2}>
                      {card.back}
                    </Text>
                  </View>
                </View>
                <View style={styles.cardMeta}>
                  <Text style={[styles.dueInfo, { color: colors.secondaryText }]}>
                    {formatDueDate(card.dueAt)}
                  </Text>
                  <Pressable onPress={() => handleDeleteCard(card)} hitSlop={8}>
                    <FontAwesome name="trash-o" size={16} color={colors.error} />
                  </Pressable>
                </View>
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
      </View>

      {/* Create/Edit Card Modal */}
      <Modal visible={showCreateModal} transparent animationType="slide">
        <Pressable style={styles.modalOverlay} onPress={closeModal}>
          <View
            style={[styles.modalContent, { backgroundColor: colors.background }]}
            onStartShouldSetResponder={() => true}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                {editingCard ? 'Edit Card' : 'New Card'}
              </Text>
              <Pressable onPress={closeModal} hitSlop={8}>
                <FontAwesome name="times" size={24} color={colors.secondaryText} />
              </Pressable>
            </View>

            <Text style={[styles.inputLabel, { color: colors.secondaryText }]}>Front</Text>
            <TextInput
              style={[styles.input, styles.textArea, {
                backgroundColor: colors.cardBackground,
                color: colors.text,
                borderColor: colors.border,
              }]}
              placeholder="Question or prompt..."
              placeholderTextColor={colors.placeholder}
              value={newCardFront}
              onChangeText={setNewCardFront}
              multiline
              autoFocus
            />

            <Text style={[styles.inputLabel, { color: colors.secondaryText }]}>Back</Text>
            <TextInput
              style={[styles.input, styles.textArea, {
                backgroundColor: colors.cardBackground,
                color: colors.text,
                borderColor: colors.border,
              }]}
              placeholder="Answer..."
              placeholderTextColor={colors.placeholder}
              value={newCardBack}
              onChangeText={setNewCardBack}
              multiline
            />

            <Pressable
              style={[styles.createButton, { backgroundColor: colors.primary }]}
              onPress={editingCard ? handleEditCard : handleCreateCard}
            >
              <Text style={styles.createButtonText}>
                {editingCard ? 'Save Changes' : 'Add Card'}
              </Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.lg,
    gap: spacing.md,
  },
  iconContainer: {
    width: 64,
    height: 64,
    borderRadius: borderRadius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerInfo: {
    flex: 1,
  },
  deckTitle: {
    ...typography.h2,
    marginBottom: spacing.xs,
  },
  deckDescription: {
    ...typography.body,
    marginBottom: spacing.sm,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  stat: {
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
  actions: {
    flexDirection: 'row',
    padding: spacing.md,
    gap: spacing.sm,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
    gap: spacing.sm,
  },
  secondaryButton: {
    backgroundColor: 'transparent',
    borderWidth: 1,
  },
  actionButtonText: {
    ...typography.body,
    fontWeight: '600',
  },
  sectionTitle: {
    ...typography.caption,
    fontWeight: '600',
    letterSpacing: 1,
    marginLeft: spacing.lg,
    marginTop: spacing.sm,
  },
  scrollView: {
    flex: 1,
  },
  content: {
    padding: spacing.md,
    paddingBottom: 100,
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
  cardItem: {
    borderRadius: borderRadius.md,
    marginBottom: spacing.sm,
    overflow: 'hidden',
  },
  cardContent: {
    padding: spacing.md,
  },
  cardSide: {
    marginBottom: spacing.sm,
  },
  cardLabel: {
    ...typography.caption,
    fontWeight: '600',
    marginBottom: 4,
  },
  cardText: {
    ...typography.body,
  },
  divider: {
    height: 1,
    marginVertical: spacing.sm,
  },
  cardMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.05)',
  },
  dueInfo: {
    ...typography.caption,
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
  inputLabel: {
    ...typography.caption,
    fontWeight: '600',
    marginBottom: spacing.xs,
  },
  input: {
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
