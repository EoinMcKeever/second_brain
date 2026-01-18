import { create } from 'zustand';
import { newsTopicsRepo } from '@/services/database/repos';
import type { NewsTopic, NewNewsTopic } from '@/types/models';

interface NewsTopicsStore {
  topics: NewsTopic[];
  enabledTopics: NewsTopic[];
  loading: boolean;
  error: string | null;

  // Actions
  loadTopics: () => Promise<void>;
  loadEnabledTopics: () => Promise<void>;
  createTopic: (data: NewNewsTopic) => Promise<NewsTopic>;
  updateTopic: (id: string, updates: Partial<NewNewsTopic>) => Promise<void>;
  toggleTopicEnabled: (id: string) => Promise<void>;
  deleteTopic: (id: string) => Promise<void>;
  seedDefaultTopics: () => Promise<void>;
  getTopicById: (id: string) => NewsTopic | undefined;
}

export const useNewsTopicsStore = create<NewsTopicsStore>((set, get) => ({
  topics: [],
  enabledTopics: [],
  loading: false,
  error: null,

  loadTopics: async () => {
    set({ loading: true, error: null });
    try {
      const topics = await newsTopicsRepo.getAll();
      const enabledTopics = topics.filter(t => t.enabled);
      set({ topics, enabledTopics, loading: false });
    } catch (error) {
      set({ error: (error as Error).message, loading: false });
      console.error('Failed to load topics:', error);
    }
  },

  loadEnabledTopics: async () => {
    try {
      const enabledTopics = await newsTopicsRepo.getEnabled();
      set({ enabledTopics });
    } catch (error) {
      console.error('Failed to load enabled topics:', error);
    }
  },

  createTopic: async (data: NewNewsTopic) => {
    try {
      const topic = await newsTopicsRepo.create(data);
      set({ topics: [...get().topics, topic] });

      if (topic.enabled) {
        set({ enabledTopics: [...get().enabledTopics, topic] });
      }

      return topic;
    } catch (error) {
      console.error('Failed to create topic:', error);
      throw error;
    }
  },

  updateTopic: async (id: string, updates: Partial<NewNewsTopic>) => {
    try {
      await newsTopicsRepo.update(id, updates);

      const updatedTopic = { ...get().getTopicById(id)!, ...updates };

      set({
        topics: get().topics.map(t => (t.id === id ? updatedTopic : t)),
      });

      // Update enabled topics list
      if (updates.enabled !== undefined) {
        if (updates.enabled) {
          set({ enabledTopics: [...get().enabledTopics, updatedTopic] });
        } else {
          set({ enabledTopics: get().enabledTopics.filter(t => t.id !== id) });
        }
      }
    } catch (error) {
      console.error('Failed to update topic:', error);
      throw error;
    }
  },

  toggleTopicEnabled: async (id: string) => {
    try {
      const topic = await newsTopicsRepo.toggleEnabled(id);

      if (topic) {
        set({
          topics: get().topics.map(t => (t.id === id ? topic : t)),
        });

        if (topic.enabled) {
          set({ enabledTopics: [...get().enabledTopics, topic] });
        } else {
          set({ enabledTopics: get().enabledTopics.filter(t => t.id !== id) });
        }
      }
    } catch (error) {
      console.error('Failed to toggle topic enabled:', error);
      throw error;
    }
  },

  deleteTopic: async (id: string) => {
    try {
      await newsTopicsRepo.delete(id);
      set({
        topics: get().topics.filter(t => t.id !== id),
        enabledTopics: get().enabledTopics.filter(t => t.id !== id),
      });
    } catch (error) {
      console.error('Failed to delete topic:', error);
      throw error;
    }
  },

  seedDefaultTopics: async () => {
    try {
      await newsTopicsRepo.seedDefaultTopics();
      await get().loadTopics();
    } catch (error) {
      console.error('Failed to seed default topics:', error);
    }
  },

  getTopicById: (id: string) => {
    return get().topics.find(t => t.id === id);
  },
}));
