import { create } from 'zustand';
import { decksRepo } from '@/services/database/repos';
import type { Deck, NewDeck } from '@/types/models';

interface DeckWithCounts extends Deck {
  totalCards: number;
  dueCards: number;
}

interface DecksStore {
  decks: DeckWithCounts[];
  loading: boolean;
  error: string | null;

  // Actions
  loadDecks: () => Promise<void>;
  createDeck: (data: NewDeck) => Promise<Deck>;
  updateDeck: (id: string, updates: Partial<NewDeck>) => Promise<void>;
  deleteDeck: (id: string) => Promise<void>;
  getDeckById: (id: string) => DeckWithCounts | undefined;
  refreshDeckCounts: () => Promise<void>;
}

export const useDecksStore = create<DecksStore>((set, get) => ({
  decks: [],
  loading: false,
  error: null,

  loadDecks: async () => {
    set({ loading: true, error: null });
    try {
      const decks = await decksRepo.getDeckWithCardCounts();
      set({ decks, loading: false });
    } catch (error) {
      set({ error: (error as Error).message, loading: false });
      console.error('Failed to load decks:', error);
    }
  },

  createDeck: async (data: NewDeck) => {
    try {
      const deck = await decksRepo.create(data);
      const deckWithCounts: DeckWithCounts = { ...deck, totalCards: 0, dueCards: 0 };
      set({ decks: [deckWithCounts, ...get().decks] });
      return deck;
    } catch (error) {
      console.error('Failed to create deck:', error);
      throw error;
    }
  },

  updateDeck: async (id: string, updates: Partial<NewDeck>) => {
    try {
      await decksRepo.update(id, updates);

      set({
        decks: get().decks.map(d =>
          d.id === id ? { ...d, ...updates, updatedAt: new Date().toISOString() } : d
        ),
      });
    } catch (error) {
      console.error('Failed to update deck:', error);
      throw error;
    }
  },

  deleteDeck: async (id: string) => {
    try {
      await decksRepo.delete(id);
      set({ decks: get().decks.filter(d => d.id !== id) });
    } catch (error) {
      console.error('Failed to delete deck:', error);
      throw error;
    }
  },

  getDeckById: (id: string) => {
    return get().decks.find(d => d.id === id);
  },

  refreshDeckCounts: async () => {
    try {
      const decks = await decksRepo.getDeckWithCardCounts();
      set({ decks });
    } catch (error) {
      console.error('Failed to refresh deck counts:', error);
    }
  },
}));
