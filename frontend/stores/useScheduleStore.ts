import { create } from 'zustand';
import { scheduleService, OptimizeResult } from '@/services/api';
import { tasksRepo } from '@/services/database/repos';
import { useTasksStore } from './useTasksStore';
import { useEventsStore } from './useEventsStore';
import { useLocationsStore } from './useLocationsStore';
import type { OptimizeUserSettings } from '@/types/api';

interface ScheduleStore {
  // State
  lastSchedule: OptimizeResult | null;
  isOptimizing: boolean;
  error: string | null;
  unscheduledTaskIds: string[];
  lastOptimizedAt: string | null;

  // Actions
  optimize: (weekStart?: Date) => Promise<OptimizeResult>;
  applySchedule: () => Promise<void>;
  clearSchedule: () => void;
  setError: (error: string | null) => void;
}

// Default user settings for optimization
const DEFAULT_SETTINGS: OptimizeUserSettings = {
  sleep_weekday_start: '00:30',
  sleep_weekday_end: '08:30',
  sleep_weekend_start: '00:30',
  sleep_weekend_end: '08:30',
  morning_routine_minutes: 60,
  evening_routine_minutes: 60,
  max_outings_per_day: 2,
  travel_default_minutes: 15,
  max_deep_work_minutes_per_day: 240,
  stability_weight: 100,
  w_unscheduled: 10000,
  w_deadline_late: 1000,
  w_priority_bonus: 100,
  w_outing_used: 50,
  w_preference_violation: 25,
};

export const useScheduleStore = create<ScheduleStore>((set, get) => ({
  lastSchedule: null,
  isOptimizing: false,
  error: null,
  unscheduledTaskIds: [],
  lastOptimizedAt: null,

  optimize: async (weekStart = new Date()) => {
    set({ isOptimizing: true, error: null });

    try {
      // Get current data from other stores
      const tasksStore = useTasksStore.getState();
      const eventsStore = useEventsStore.getState();
      const locationsStore = useLocationsStore.getState();

      // Load data if not already loaded
      if (tasksStore.tasks.length === 0) {
        await tasksStore.loadTasks();
      }
      if (locationsStore.locations.length === 0) {
        await locationsStore.loadLocations();
        await locationsStore.loadTravelTimes();
      }

      // Get tasks to optimize (flexible, incomplete)
      const tasks = tasksStore.tasks.filter(
        t => t.isFlexible && t.status === 'todo' && !t.isArchived
      );

      // Get events for the week
      const weekStartDate = new Date(weekStart);
      weekStartDate.setHours(0, 0, 0, 0);
      const weekEndDate = new Date(weekStartDate);
      weekEndDate.setDate(weekEndDate.getDate() + 7);

      const events = await eventsStore.loadEventsInRange(
        weekStartDate.toISOString(),
        weekEndDate.toISOString()
      );

      // Call optimizer
      const result = await scheduleService.optimize({
        tasks,
        events,
        locations: locationsStore.locations,
        travelTimes: locationsStore.travelTimes,
        settings: DEFAULT_SETTINGS,
        weekStart,
      });

      set({
        lastSchedule: result,
        isOptimizing: false,
        unscheduledTaskIds: result.unscheduledTaskIds || [],
        lastOptimizedAt: new Date().toISOString(),
        error: result.success ? null : result.error || 'Optimization failed',
      });

      return result;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      set({
        isOptimizing: false,
        error: errorMessage,
      });
      return {
        success: false,
        error: errorMessage,
      };
    }
  },

  applySchedule: async () => {
    const { lastSchedule } = get();

    if (!lastSchedule || !lastSchedule.scheduledItems?.length) {
      return;
    }

    try {
      // Apply scheduled times to tasks in database
      await tasksRepo.applyScheduledTimes(lastSchedule.scheduledItems);

      // Refresh tasks store to reflect changes
      await useTasksStore.getState().loadTasks();
    } catch (error) {
      console.error('Failed to apply schedule:', error);
      set({
        error: error instanceof Error ? error.message : 'Failed to apply schedule',
      });
    }
  },

  clearSchedule: () => {
    set({
      lastSchedule: null,
      error: null,
      unscheduledTaskIds: [],
      lastOptimizedAt: null,
    });
  },

  setError: (error: string | null) => {
    set({ error });
  },
}));
