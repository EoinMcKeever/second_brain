import { create } from 'zustand';
import { goalsRepo } from '@/services/database/repos';
import type { Goal, NewGoal, TodoFilter } from '@/types/models';

interface GoalProgress {
  total: number;
  completed: number;
}

interface GoalsStore {
  goals: Goal[];
  goalsBySection: Record<string, Goal[]>;
  goalProgress: Record<string, GoalProgress>;  // goalId -> progress
  filteredGoals: Goal[];
  loading: boolean;
  error: string | null;

  // Archive state
  archivedGoals: Goal[];
  archivedGoalsBySection: Record<string, Goal[]>;

  // Actions
  loadGoals: () => Promise<void>;
  loadGoalsForSection: (sectionId: string) => Promise<void>;
  loadFilteredGoals: (filter: TodoFilter) => Promise<void>;
  createGoal: (data: NewGoal) => Promise<Goal>;
  updateGoal: (id: string, updates: Partial<NewGoal>) => Promise<void>;
  deleteGoal: (id: string) => Promise<void>;
  getGoalById: (id: string) => Goal | undefined;
  fetchGoalById: (id: string) => Promise<Goal | null>;
  getGoalProgress: (goalId: string) => Promise<GoalProgress>;
  loadProgressForGoals: (goalIds: string[]) => Promise<void>;
  refreshGoalProgress: (goalId: string) => Promise<void>;

  // Archive actions
  loadArchivedGoals: () => Promise<void>;
  loadArchivedGoalsForSection: (sectionId: string) => Promise<void>;
  archiveGoal: (id: string) => Promise<void>;
  unarchiveGoal: (id: string) => Promise<void>;
}

export const useGoalsStore = create<GoalsStore>((set, get) => ({
  goals: [],
  goalsBySection: {},
  goalProgress: {},
  filteredGoals: [],
  loading: false,
  error: null,
  archivedGoals: [],
  archivedGoalsBySection: {},

  loadGoals: async () => {
    set({ loading: true, error: null });
    try {
      const goals = await goalsRepo.getAll();
      set({ goals, loading: false });
    } catch (error) {
      set({ error: (error as Error).message, loading: false });
      console.error('Failed to load goals:', error);
    }
  },

  loadGoalsForSection: async (sectionId: string) => {
    try {
      const goals = await goalsRepo.getGoalsForSection(sectionId);
      set({
        goalsBySection: {
          ...get().goalsBySection,
          [sectionId]: goals,
        },
      });
    } catch (error) {
      console.error('Failed to load goals for section:', error);
    }
  },

  loadFilteredGoals: async (filter: TodoFilter) => {
    try {
      const filteredGoals = await goalsRepo.getGoalsFiltered(filter);
      set({ filteredGoals });
    } catch (error) {
      console.error('Failed to load filtered goals:', error);
    }
  },

  createGoal: async (data: NewGoal) => {
    try {
      const goal = await goalsRepo.create(data);
      set({ goals: [goal, ...get().goals] });

      // Update section cache if loaded
      const sectionGoals = get().goalsBySection[data.sectionId];
      if (sectionGoals) {
        set({
          goalsBySection: {
            ...get().goalsBySection,
            [data.sectionId]: [goal, ...sectionGoals],
          },
        });
      }

      return goal;
    } catch (error) {
      console.error('Failed to create goal:', error);
      throw error;
    }
  },

  updateGoal: async (id: string, updates: Partial<NewGoal>) => {
    try {
      await goalsRepo.update(id, updates);

      const updatedGoal = { ...get().getGoalById(id)!, ...updates, updatedAt: new Date().toISOString() };

      set({
        goals: get().goals.map(g => (g.id === id ? updatedGoal : g)),
      });

      // Update section cache
      const sectionId = updatedGoal.sectionId;
      const sectionGoals = get().goalsBySection[sectionId];
      if (sectionGoals) {
        set({
          goalsBySection: {
            ...get().goalsBySection,
            [sectionId]: sectionGoals.map(g => (g.id === id ? updatedGoal : g)),
          },
        });
      }
    } catch (error) {
      console.error('Failed to update goal:', error);
      throw error;
    }
  },

  deleteGoal: async (id: string) => {
    try {
      const goal = get().getGoalById(id);
      await goalsRepo.delete(id);

      set({ goals: get().goals.filter(g => g.id !== id) });

      // Update section cache
      if (goal) {
        const sectionGoals = get().goalsBySection[goal.sectionId];
        if (sectionGoals) {
          set({
            goalsBySection: {
              ...get().goalsBySection,
              [goal.sectionId]: sectionGoals.filter(g => g.id !== id),
            },
          });
        }
      }
    } catch (error) {
      console.error('Failed to delete goal:', error);
      throw error;
    }
  },

  getGoalById: (id: string) => {
    // Search both active and archived goals
    return get().goals.find(g => g.id === id) || get().archivedGoals.find(g => g.id === id);
  },

  fetchGoalById: async (id: string) => {
    // First check in-memory
    const cached = get().getGoalById(id);
    if (cached) return cached;

    // Fetch from database
    try {
      const goal = await goalsRepo.getById(id);
      return goal;
    } catch (error) {
      console.error('Failed to fetch goal by id:', error);
      return null;
    }
  },

  getGoalProgress: async (goalId: string) => {
    try {
      const progress = await goalsRepo.getGoalProgress(goalId);
      // Update cache
      set({
        goalProgress: {
          ...get().goalProgress,
          [goalId]: progress,
        },
      });
      return progress;
    } catch (error) {
      console.error('Failed to get goal progress:', error);
      return { total: 0, completed: 0 };
    }
  },

  loadProgressForGoals: async (goalIds: string[]) => {
    try {
      const progressMap: Record<string, GoalProgress> = {};
      // Load progress for each goal
      await Promise.all(
        goalIds.map(async (goalId) => {
          const progress = await goalsRepo.getGoalProgress(goalId);
          progressMap[goalId] = progress;
        })
      );
      set({
        goalProgress: {
          ...get().goalProgress,
          ...progressMap,
        },
      });
    } catch (error) {
      console.error('Failed to load progress for goals:', error);
    }
  },

  refreshGoalProgress: async (goalId: string) => {
    try {
      const progress = await goalsRepo.getGoalProgress(goalId);
      set({
        goalProgress: {
          ...get().goalProgress,
          [goalId]: progress,
        },
      });
    } catch (error) {
      console.error('Failed to refresh goal progress:', error);
    }
  },

  // Archive methods
  loadArchivedGoals: async () => {
    try {
      const archivedGoals = await goalsRepo.getArchivedGoals();
      set({ archivedGoals });
    } catch (error) {
      console.error('Failed to load archived goals:', error);
    }
  },

  loadArchivedGoalsForSection: async (sectionId: string) => {
    try {
      const goals = await goalsRepo.getArchivedGoalsForSection(sectionId);
      set({
        archivedGoalsBySection: {
          ...get().archivedGoalsBySection,
          [sectionId]: goals,
        },
      });
    } catch (error) {
      console.error('Failed to load archived goals for section:', error);
    }
  },

  archiveGoal: async (id: string) => {
    try {
      const goal = get().getGoalById(id);
      await goalsRepo.archive(id);

      // Remove from active caches
      set({
        goals: get().goals.filter(g => g.id !== id),
      });

      if (goal) {
        const sectionGoals = get().goalsBySection[goal.sectionId];
        if (sectionGoals) {
          set({
            goalsBySection: {
              ...get().goalsBySection,
              [goal.sectionId]: sectionGoals.filter(g => g.id !== id),
            },
          });
        }
      }

      // Reload archived goals
      await get().loadArchivedGoals();
    } catch (error) {
      console.error('Failed to archive goal:', error);
      throw error;
    }
  },

  unarchiveGoal: async (id: string) => {
    try {
      const goal = get().archivedGoals.find(g => g.id === id);
      await goalsRepo.unarchive(id);

      // Remove from archived caches
      set({
        archivedGoals: get().archivedGoals.filter(g => g.id !== id),
      });

      if (goal) {
        if (get().archivedGoalsBySection[goal.sectionId]) {
          set({
            archivedGoalsBySection: {
              ...get().archivedGoalsBySection,
              [goal.sectionId]: get().archivedGoalsBySection[goal.sectionId].filter(g => g.id !== id),
            },
          });
        }
      }

      // Reload active goals
      await get().loadGoals();
    } catch (error) {
      console.error('Failed to unarchive goal:', error);
      throw error;
    }
  },
}));
