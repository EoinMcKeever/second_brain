import { create } from 'zustand';
import { sectionsRepo } from '@/services/database/repos';
import type { Section, NewSection } from '@/types/models';

interface SectionsStore {
  sections: Section[];
  inboxSection: Section | null;
  loading: boolean;
  error: string | null;

  // Actions
  loadSections: () => Promise<void>;
  getInboxSection: () => Promise<Section | null>;
  createSection: (data: NewSection) => Promise<Section>;
  updateSection: (id: string, updates: Partial<NewSection>) => Promise<void>;
  deleteSection: (id: string) => Promise<boolean>;
  reorderSections: (orderedIds: string[]) => Promise<void>;
  getSectionById: (id: string) => Section | undefined;
}

export const useSectionsStore = create<SectionsStore>((set, get) => ({
  sections: [],
  inboxSection: null,
  loading: false,
  error: null,

  loadSections: async () => {
    set({ loading: true, error: null });
    try {
      const sections = await sectionsRepo.getAll();
      const inboxSection = sections.find(s => s.systemKey === 'INBOX') || null;
      set({ sections, inboxSection, loading: false });
    } catch (error) {
      set({ error: (error as Error).message, loading: false });
      console.error('Failed to load sections:', error);
    }
  },

  getInboxSection: async () => {
    try {
      const inbox = await sectionsRepo.getInboxSection();
      if (inbox) {
        set({ inboxSection: inbox });
      }
      return inbox;
    } catch (error) {
      console.error('Failed to get inbox section:', error);
      return null;
    }
  },

  createSection: async (data: NewSection) => {
    try {
      const section = await sectionsRepo.create(data);
      set({ sections: [...get().sections, section] });
      return section;
    } catch (error) {
      console.error('Failed to create section:', error);
      throw error;
    }
  },

  updateSection: async (id: string, updates: Partial<NewSection>) => {
    try {
      await sectionsRepo.update(id, updates);
      set({
        sections: get().sections.map(s =>
          s.id === id ? { ...s, ...updates, updatedAt: new Date().toISOString() } : s
        ),
      });
    } catch (error) {
      console.error('Failed to update section:', error);
      throw error;
    }
  },

  deleteSection: async (id: string) => {
    try {
      const success = await sectionsRepo.delete(id);
      if (success) {
        set({ sections: get().sections.filter(s => s.id !== id) });
      }
      return success;
    } catch (error) {
      console.error('Failed to delete section:', error);
      throw error;
    }
  },

  reorderSections: async (orderedIds: string[]) => {
    try {
      await sectionsRepo.reorder(orderedIds);
      const sections = get().sections;
      const reordered = orderedIds
        .map((id, index) => {
          const section = sections.find(s => s.id === id);
          return section ? { ...section, orderIndex: index } : null;
        })
        .filter((s): s is Section => s !== null);
      set({ sections: reordered });
    } catch (error) {
      console.error('Failed to reorder sections:', error);
      throw error;
    }
  },

  getSectionById: (id: string) => {
    return get().sections.find(s => s.id === id);
  },
}));
