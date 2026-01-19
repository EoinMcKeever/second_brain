/**
 * Scheduling Rules Store
 * Manages focus time blocks and scheduling rules for calendar optimization
 */
import { create } from 'zustand';
import { schedulingRulesRepo } from '@/services/database/repos';
import type { SchedulingRule, NewSchedulingRule, SchedulingRuleType } from '@/types/models';

interface SchedulingRulesStore {
  rules: SchedulingRule[];
  loading: boolean;
  error: string | null;

  // Rules actions
  loadRules: () => Promise<void>;
  getActiveRules: () => SchedulingRule[];
  getRulesByType: (type: SchedulingRuleType) => SchedulingRule[];
  createRule: (data: NewSchedulingRule) => Promise<SchedulingRule>;
  updateRule: (id: string, updates: Partial<NewSchedulingRule>) => Promise<void>;
  deleteRule: (id: string) => Promise<void>;
  toggleRuleActive: (id: string) => Promise<boolean>;
  reorderRules: (orderedIds: string[]) => Promise<void>;
  getRuleById: (id: string) => SchedulingRule | undefined;
}

export const useSchedulingRulesStore = create<SchedulingRulesStore>((set, get) => ({
  rules: [],
  loading: false,
  error: null,

  loadRules: async () => {
    set({ loading: true, error: null });
    try {
      const rules = await schedulingRulesRepo.getAllRules();
      set({ rules, loading: false });
    } catch (error) {
      set({ error: (error as Error).message, loading: false });
      console.error('Failed to load scheduling rules:', error);
    }
  },

  getActiveRules: () => {
    return get().rules.filter(r => r.isActive);
  },

  getRulesByType: (type: SchedulingRuleType) => {
    return get().rules.filter(r => r.ruleType === type);
  },

  createRule: async (data: NewSchedulingRule) => {
    try {
      const rule = await schedulingRulesRepo.createRule(data);
      set({ rules: [...get().rules, rule] });
      return rule;
    } catch (error) {
      console.error('Failed to create rule:', error);
      throw error;
    }
  },

  updateRule: async (id: string, updates: Partial<NewSchedulingRule>) => {
    try {
      await schedulingRulesRepo.updateRule(id, updates);
      set({
        rules: get().rules.map(r =>
          r.id === id ? { ...r, ...updates, updatedAt: new Date().toISOString() } : r
        ),
      });
    } catch (error) {
      console.error('Failed to update rule:', error);
      throw error;
    }
  },

  deleteRule: async (id: string) => {
    try {
      await schedulingRulesRepo.deleteRule(id);
      set({ rules: get().rules.filter(r => r.id !== id) });
    } catch (error) {
      console.error('Failed to delete rule:', error);
      throw error;
    }
  },

  toggleRuleActive: async (id: string) => {
    try {
      const newState = await schedulingRulesRepo.toggleRuleActive(id);
      set({
        rules: get().rules.map(r =>
          r.id === id ? { ...r, isActive: newState } : r
        ),
      });
      return newState;
    } catch (error) {
      console.error('Failed to toggle rule:', error);
      throw error;
    }
  },

  reorderRules: async (orderedIds: string[]) => {
    try {
      await schedulingRulesRepo.reorderRules(orderedIds);
      const rules = get().rules;
      const reordered = orderedIds
        .map((id, index) => {
          const rule = rules.find(r => r.id === id);
          return rule ? { ...rule, sortIndex: index } : null;
        })
        .filter((r): r is SchedulingRule => r !== null);
      set({ rules: reordered });
    } catch (error) {
      console.error('Failed to reorder rules:', error);
      throw error;
    }
  },

  getRuleById: (id: string) => {
    return get().rules.find(r => r.id === id);
  },
}));
