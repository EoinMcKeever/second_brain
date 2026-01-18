import { create } from 'zustand';
import { cardsRepo } from '@/services/database/repos';
import type { Card, NewCard, CardRating } from '@/types/models';

interface CardsStore {
  cards: Card[];
  cardsByDeck: Record<string, Card[]>;
  dueCards: Card[];
  currentReviewCard: Card | null;
  reviewQueue: Card[];
  loading: boolean;
  error: string | null;

  // Actions
  loadCards: () => Promise<void>;
  loadCardsForDeck: (deckId: string) => Promise<void>;
  loadDueCards: (deckId?: string) => Promise<void>;
  startReview: (deckId?: string) => Promise<void>;
  createCard: (data: NewCard) => Promise<Card>;
  updateCard: (id: string, updates: Partial<Card>) => Promise<void>;
  deleteCard: (id: string) => Promise<void>;
  submitReview: (cardId: string, rating: CardRating) => Promise<void>;
  nextReviewCard: () => void;
  getCardById: (id: string) => Card | undefined;
}

export const useCardsStore = create<CardsStore>((set, get) => ({
  cards: [],
  cardsByDeck: {},
  dueCards: [],
  currentReviewCard: null,
  reviewQueue: [],
  loading: false,
  error: null,

  loadCards: async () => {
    set({ loading: true, error: null });
    try {
      const cards = await cardsRepo.getAll();
      set({ cards, loading: false });
    } catch (error) {
      set({ error: (error as Error).message, loading: false });
      console.error('Failed to load cards:', error);
    }
  },

  loadCardsForDeck: async (deckId: string) => {
    try {
      const cards = await cardsRepo.getCardsForDeck(deckId);
      set({
        cardsByDeck: {
          ...get().cardsByDeck,
          [deckId]: cards,
        },
      });
    } catch (error) {
      console.error('Failed to load cards for deck:', error);
    }
  },

  loadDueCards: async (deckId?: string) => {
    try {
      const cards = await cardsRepo.getDueCards(deckId);
      set({ dueCards: cards });
    } catch (error) {
      console.error('Failed to load due cards:', error);
    }
  },

  startReview: async (deckId?: string) => {
    try {
      const dueCards = await cardsRepo.getDueCards(deckId);
      if (dueCards.length > 0) {
        set({
          reviewQueue: dueCards.slice(1),
          currentReviewCard: dueCards[0],
          dueCards,
        });
      } else {
        set({
          reviewQueue: [],
          currentReviewCard: null,
          dueCards: [],
        });
      }
    } catch (error) {
      console.error('Failed to start review:', error);
    }
  },

  createCard: async (data: NewCard) => {
    try {
      const card = await cardsRepo.create(data);

      set({ cards: [card, ...get().cards] });

      // Update deck cache
      const deckCards = get().cardsByDeck[data.deckId];
      if (deckCards) {
        set({
          cardsByDeck: {
            ...get().cardsByDeck,
            [data.deckId]: [card, ...deckCards],
          },
        });
      }

      return card;
    } catch (error) {
      console.error('Failed to create card:', error);
      throw error;
    }
  },

  updateCard: async (id: string, updates: Partial<Card>) => {
    try {
      await cardsRepo.update(id, updates);

      const oldCard = get().getCardById(id);
      const updatedCard = { ...oldCard!, ...updates, updatedAt: new Date().toISOString() };

      set({
        cards: get().cards.map(c => (c.id === id ? updatedCard : c)),
      });

      // Update deck cache
      if (oldCard) {
        const deckCards = get().cardsByDeck[oldCard.deckId];
        if (deckCards) {
          set({
            cardsByDeck: {
              ...get().cardsByDeck,
              [oldCard.deckId]: deckCards.map(c => (c.id === id ? updatedCard : c)),
            },
          });
        }
      }
    } catch (error) {
      console.error('Failed to update card:', error);
      throw error;
    }
  },

  deleteCard: async (id: string) => {
    try {
      const card = get().getCardById(id);
      await cardsRepo.delete(id);

      set({ cards: get().cards.filter(c => c.id !== id) });

      // Update deck cache
      if (card) {
        const deckCards = get().cardsByDeck[card.deckId];
        if (deckCards) {
          set({
            cardsByDeck: {
              ...get().cardsByDeck,
              [card.deckId]: deckCards.filter(c => c.id !== id),
            },
          });
        }
      }
    } catch (error) {
      console.error('Failed to delete card:', error);
      throw error;
    }
  },

  submitReview: async (cardId: string, rating: CardRating) => {
    try {
      const updatedCard = await cardsRepo.applyReview(cardId, rating);

      if (updatedCard) {
        // Update in all caches
        set({
          cards: get().cards.map(c => (c.id === cardId ? updatedCard : c)),
          dueCards: get().dueCards.filter(c => c.id !== cardId),
        });

        // Move to next card
        get().nextReviewCard();
      }
    } catch (error) {
      console.error('Failed to submit review:', error);
      throw error;
    }
  },

  nextReviewCard: () => {
    const queue = get().reviewQueue;
    if (queue.length > 0) {
      set({
        currentReviewCard: queue[0],
        reviewQueue: queue.slice(1),
      });
    } else {
      set({ currentReviewCard: null });
    }
  },

  getCardById: (id: string) => {
    return get().cards.find(c => c.id === id);
  },
}));
