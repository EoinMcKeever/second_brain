import { create } from 'zustand';
import { sportsRepo } from '@/services/database/repos/sportsRepo';
import { sessionTypesRepo, SessionTypeWithInherited } from '@/services/database/repos/sessionTypesRepo';
import { exerciseGoalsRepo, ExerciseGoalWithContext } from '@/services/database/repos/exerciseGoalsRepo';
import { sessionLogsRepo, SessionLogWithContext } from '@/services/database/repos/sessionLogsRepo';
import { classSchedulesRepo } from '@/services/database/repos/classSchedulesRepo';
import { workoutExercisesRepo } from '@/services/database/repos/workoutExercisesRepo';
import type {
  Sport,
  NewSport,
  SessionType,
  NewSessionType,
  ExerciseGoal,
  NewExerciseGoal,
  SessionLog,
  NewSessionLog,
  ClassSchedule,
  NewClassSchedule,
  WorkoutExercise,
  NewWorkoutExercise,
  SportProgress,
  SessionTypeProgress,
  SessionTypeMinProgress,
  ExerciseResult,
  TimeOfDayPreference,
} from '@/types/models';

interface ExerciseStore {
  // Data
  sports: Sport[];
  sessionTypes: SessionType[];
  exerciseGoals: ExerciseGoal[];
  classOptions: ClassSchedule[];
  workoutTemplates: Record<string, WorkoutExercise[]>; // keyed by sessionTypeId
  sessionLogs: SessionLog[];
  upcomingClasses: Array<ClassSchedule & { nextDate: Date }>;

  // UI State
  selectedSportId: string | null;
  selectedSessionTypeId: string | null;
  loading: boolean;
  error: string | null;

  // ==================== SPORT ACTIONS ====================
  loadSports: () => Promise<void>;
  createSport: (sport: NewSport) => Promise<Sport>;
  updateSport: (id: string, updates: Partial<NewSport>) => Promise<void>;
  deleteSport: (id: string) => Promise<void>;
  reorderSports: (ids: string[]) => Promise<void>;
  toggleSportActive: (id: string) => Promise<boolean>;
  setSportGoal: (id: string, weeklyGoal: number | null, preferredTimeOfDay?: TimeOfDayPreference) => Promise<Sport | null>;

  // ==================== SESSION TYPE ACTIONS ====================
  loadSessionTypes: (sportId?: string) => Promise<void>;
  createSessionType: (sessionType: NewSessionType) => Promise<SessionType>;
  updateSessionType: (id: string, updates: Partial<NewSessionType>) => Promise<void>;
  deleteSessionType: (id: string) => Promise<void>;
  reorderSessionTypes: (sportId: string, ids: string[]) => Promise<void>;
  toggleSessionTypeActive: (id: string) => Promise<boolean>;

  // ==================== GOAL ACTIONS ====================
  loadGoals: () => Promise<void>;
  setGoal: (sessionTypeId: string, goal: Partial<NewExerciseGoal>) => Promise<ExerciseGoal>;
  deleteGoal: (id: string) => Promise<void>;
  setMinimum: (sessionTypeId: string, minPerWeek: number, options?: Partial<NewExerciseGoal>) => Promise<ExerciseGoal>;
  removeMinimum: (sessionTypeId: string) => Promise<void>;
  validateSportGoal: (sportId: string, proposedGoal: number) => Promise<{ isValid: boolean; currentMinimumsTotal: number; message?: string }>;

  // ==================== CLASS OPTIONS ACTIONS ====================
  loadClassOptions: (sessionTypeId?: string) => Promise<void>;
  loadUpcomingClasses: (days?: number) => Promise<void>;
  addClassOption: (option: NewClassSchedule) => Promise<ClassSchedule>;
  updateClassOption: (id: string, updates: Partial<NewClassSchedule>) => Promise<void>;
  removeClassOption: (id: string) => Promise<void>;

  // ==================== WORKOUT TEMPLATE ACTIONS ====================
  loadWorkoutTemplate: (sessionTypeId: string) => Promise<void>;
  addExercise: (exercise: NewWorkoutExercise) => Promise<WorkoutExercise>;
  updateExercise: (id: string, updates: Partial<NewWorkoutExercise>) => Promise<void>;
  removeExercise: (id: string, sessionTypeId: string) => Promise<void>;
  reorderExercises: (sessionTypeId: string, ids: string[]) => Promise<void>;

  // ==================== SESSION LOGGING ACTIONS ====================
  loadSessionLogs: () => Promise<void>;
  logSession: (
    sessionTypeId: string,
    durationMinutes: number,
    perceivedEffort: number,
    notes?: string,
    exerciseResults?: ExerciseResult[],
    taskId?: string
  ) => Promise<SessionLog>;
  deleteSessionLog: (id: string) => Promise<void>;

  // ==================== SELECTORS ====================
  getSportById: (id: string) => Sport | undefined;
  getSessionTypeById: (id: string) => SessionType | undefined;
  getSessionTypesBySport: (sportId: string) => SessionType[];
  getGoalForSessionType: (sessionTypeId: string) => ExerciseGoal | null;
  getClassesForSessionType: (sessionTypeId: string) => ClassSchedule[];
  getExercisesForSessionType: (sessionTypeId: string) => WorkoutExercise[];
  getSessionTypeWithInheritedProps: (id: string) => SessionType & { effectiveIcon: string | null; effectiveColor: string | null } | undefined;
  getMinimumsTotal: (sportId: string) => number;
  getAvailableMinimumSlots: (sportId: string, excludeSessionTypeId?: string) => number;

  // ==================== PROGRESS TRACKING ====================
  getWeeklyProgress: () => SportProgress[];
  getSessionTypeProgress: () => SessionTypeProgress[];

  // ==================== INITIALIZATION ====================
  initialize: () => Promise<void>;
  refresh: () => Promise<void>;
  setSelectedSport: (id: string | null) => void;
  setSelectedSessionType: (id: string | null) => void;
}

/**
 * Get ISO week number for a date
 */
function getISOWeek(date: Date): number {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
}

/**
 * Get ISO week year for a date
 */
function getISOWeekYear(date: Date): number {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  return d.getUTCFullYear();
}

export const useExerciseStore = create<ExerciseStore>((set, get) => ({
  // Initial State
  sports: [],
  sessionTypes: [],
  exerciseGoals: [],
  classOptions: [],
  workoutTemplates: {},
  sessionLogs: [],
  upcomingClasses: [],
  selectedSportId: null,
  selectedSessionTypeId: null,
  loading: false,
  error: null,

  // ==================== SPORT ACTIONS ====================

  loadSports: async () => {
    try {
      const sports = await sportsRepo.getAll();
      set({ sports });
    } catch (error) {
      console.error('Failed to load sports:', error);
      set({ error: (error as Error).message });
    }
  },

  createSport: async (data: NewSport) => {
    try {
      const sport = await sportsRepo.create(data);
      set({ sports: [...get().sports, sport] });
      return sport;
    } catch (error) {
      console.error('Failed to create sport:', error);
      throw error;
    }
  },

  updateSport: async (id: string, updates: Partial<NewSport>) => {
    try {
      await sportsRepo.update(id, updates);
      const updated = await sportsRepo.getById(id);
      if (updated) {
        const sports = get().sports.map(s => (s.id === id ? updated : s));
        set({ sports });
      }
    } catch (error) {
      console.error('Failed to update sport:', error);
      throw error;
    }
  },

  deleteSport: async (id: string) => {
    try {
      await sportsRepo.delete(id);
      const sports = get().sports.filter(s => s.id !== id);
      // Also remove related session types from state
      const sessionTypes = get().sessionTypes.filter(st => st.sportId !== id);
      set({ sports, sessionTypes });
    } catch (error) {
      console.error('Failed to delete sport:', error);
      throw error;
    }
  },

  reorderSports: async (ids: string[]) => {
    try {
      await sportsRepo.reorder(ids);
      await get().loadSports();
    } catch (error) {
      console.error('Failed to reorder sports:', error);
      throw error;
    }
  },

  toggleSportActive: async (id: string) => {
    try {
      const newIsActive = await sportsRepo.toggleActive(id);
      const sports = get().sports.map(s =>
        s.id === id ? { ...s, isActive: newIsActive } : s
      );
      set({ sports });
      return newIsActive;
    } catch (error) {
      console.error('Failed to toggle sport:', error);
      throw error;
    }
  },

  setSportGoal: async (id: string, weeklyGoal: number | null, preferredTimeOfDay?: TimeOfDayPreference) => {
    try {
      // Validate that goal is not less than current minimums
      if (weeklyGoal !== null) {
        const validation = await exerciseGoalsRepo.validateSportGoal(id, weeklyGoal);
        if (!validation.isValid) {
          throw new Error(validation.message);
        }
      }

      const updated = await sportsRepo.setSportGoal(id, weeklyGoal, preferredTimeOfDay);
      if (updated) {
        const sports = get().sports.map(s => (s.id === id ? updated : s));
        set({ sports });
      }
      return updated;
    } catch (error) {
      console.error('Failed to set sport goal:', error);
      throw error;
    }
  },

  // ==================== SESSION TYPE ACTIONS ====================

  loadSessionTypes: async (sportId?: string) => {
    try {
      const sessionTypes = sportId
        ? await sessionTypesRepo.getBySportId(sportId)
        : await sessionTypesRepo.getAll();
      set({ sessionTypes });
    } catch (error) {
      console.error('Failed to load session types:', error);
      set({ error: (error as Error).message });
    }
  },

  createSessionType: async (data: NewSessionType) => {
    try {
      const sessionType = await sessionTypesRepo.create(data);
      set({ sessionTypes: [...get().sessionTypes, sessionType] });
      return sessionType;
    } catch (error) {
      console.error('Failed to create session type:', error);
      throw error;
    }
  },

  updateSessionType: async (id: string, updates: Partial<NewSessionType>) => {
    try {
      await sessionTypesRepo.update(id, updates);
      const updated = await sessionTypesRepo.getById(id);
      if (updated) {
        const sessionTypes = get().sessionTypes.map(st => (st.id === id ? updated : st));
        set({ sessionTypes });
      }
    } catch (error) {
      console.error('Failed to update session type:', error);
      throw error;
    }
  },

  deleteSessionType: async (id: string) => {
    try {
      await sessionTypesRepo.delete(id);
      const sessionTypes = get().sessionTypes.filter(st => st.id !== id);
      set({ sessionTypes });
    } catch (error) {
      console.error('Failed to delete session type:', error);
      throw error;
    }
  },

  reorderSessionTypes: async (sportId: string, ids: string[]) => {
    try {
      await sessionTypesRepo.reorder(sportId, ids);
      await get().loadSessionTypes();
    } catch (error) {
      console.error('Failed to reorder session types:', error);
      throw error;
    }
  },

  toggleSessionTypeActive: async (id: string) => {
    try {
      const newIsActive = await sessionTypesRepo.toggleActive(id);
      const sessionTypes = get().sessionTypes.map(st =>
        st.id === id ? { ...st, isActive: newIsActive } : st
      );
      set({ sessionTypes });
      return newIsActive;
    } catch (error) {
      console.error('Failed to toggle session type:', error);
      throw error;
    }
  },

  // ==================== GOAL ACTIONS ====================

  loadGoals: async () => {
    try {
      const exerciseGoals = await exerciseGoalsRepo.getAll();
      set({ exerciseGoals });
    } catch (error) {
      console.error('Failed to load goals:', error);
      set({ error: (error as Error).message });
    }
  },

  setGoal: async (sessionTypeId: string, goal: Partial<NewExerciseGoal>) => {
    try {
      const newGoal = await exerciseGoalsRepo.setGoal(sessionTypeId, goal);
      const existing = get().exerciseGoals.find(g => g.sessionTypeId === sessionTypeId);
      if (existing) {
        const exerciseGoals = get().exerciseGoals.map(g =>
          g.sessionTypeId === sessionTypeId ? newGoal : g
        );
        set({ exerciseGoals });
      } else {
        set({ exerciseGoals: [...get().exerciseGoals, newGoal] });
      }
      return newGoal;
    } catch (error) {
      console.error('Failed to set goal:', error);
      throw error;
    }
  },

  deleteGoal: async (id: string) => {
    try {
      await exerciseGoalsRepo.delete(id);
      const exerciseGoals = get().exerciseGoals.filter(g => g.id !== id);
      set({ exerciseGoals });
    } catch (error) {
      console.error('Failed to delete goal:', error);
      throw error;
    }
  },

  setMinimum: async (sessionTypeId: string, minPerWeek: number, options?: Partial<NewExerciseGoal>) => {
    try {
      const newGoal = await exerciseGoalsRepo.setMinimum(sessionTypeId, minPerWeek, options);

      // Update local state
      if (minPerWeek === 0) {
        // Remove from state
        const exerciseGoals = get().exerciseGoals.filter(g => g.sessionTypeId !== sessionTypeId);
        set({ exerciseGoals });
      } else {
        const existing = get().exerciseGoals.find(g => g.sessionTypeId === sessionTypeId);
        if (existing) {
          const exerciseGoals = get().exerciseGoals.map(g =>
            g.sessionTypeId === sessionTypeId ? newGoal : g
          );
          set({ exerciseGoals });
        } else {
          set({ exerciseGoals: [...get().exerciseGoals, newGoal] });
        }
      }

      return newGoal;
    } catch (error) {
      console.error('Failed to set minimum:', error);
      throw error;
    }
  },

  removeMinimum: async (sessionTypeId: string) => {
    try {
      await exerciseGoalsRepo.removeMinimum(sessionTypeId);
      const exerciseGoals = get().exerciseGoals.filter(g => g.sessionTypeId !== sessionTypeId);
      set({ exerciseGoals });
    } catch (error) {
      console.error('Failed to remove minimum:', error);
      throw error;
    }
  },

  validateSportGoal: async (sportId: string, proposedGoal: number) => {
    return exerciseGoalsRepo.validateSportGoal(sportId, proposedGoal);
  },

  // ==================== CLASS OPTIONS ACTIONS ====================

  loadClassOptions: async (sessionTypeId?: string) => {
    try {
      const classOptions = sessionTypeId
        ? await classSchedulesRepo.getBySessionTypeId(sessionTypeId)
        : await classSchedulesRepo.getActive();
      set({ classOptions });
    } catch (error) {
      console.error('Failed to load class options:', error);
      set({ error: (error as Error).message });
    }
  },

  loadUpcomingClasses: async (days: number = 7) => {
    try {
      const upcomingClasses = await classSchedulesRepo.getUpcoming(days);
      set({ upcomingClasses });
    } catch (error) {
      console.error('Failed to load upcoming classes:', error);
      set({ error: (error as Error).message });
    }
  },

  addClassOption: async (data: NewClassSchedule) => {
    try {
      const classOption = await classSchedulesRepo.create(data);
      set({ classOptions: [...get().classOptions, classOption] });
      await get().loadUpcomingClasses();
      return classOption;
    } catch (error) {
      console.error('Failed to add class option:', error);
      throw error;
    }
  },

  updateClassOption: async (id: string, updates: Partial<NewClassSchedule>) => {
    try {
      await classSchedulesRepo.update(id, updates);
      const updated = await classSchedulesRepo.getById(id);
      if (updated) {
        const classOptions = get().classOptions.map(c => (c.id === id ? updated : c));
        set({ classOptions });
        await get().loadUpcomingClasses();
      }
    } catch (error) {
      console.error('Failed to update class option:', error);
      throw error;
    }
  },

  removeClassOption: async (id: string) => {
    try {
      await classSchedulesRepo.delete(id);
      const classOptions = get().classOptions.filter(c => c.id !== id);
      set({ classOptions });
      await get().loadUpcomingClasses();
    } catch (error) {
      console.error('Failed to remove class option:', error);
      throw error;
    }
  },

  // ==================== WORKOUT TEMPLATE ACTIONS ====================

  loadWorkoutTemplate: async (sessionTypeId: string) => {
    try {
      const exercises = await workoutExercisesRepo.getBySessionTypeId(sessionTypeId);
      set({
        workoutTemplates: {
          ...get().workoutTemplates,
          [sessionTypeId]: exercises,
        },
      });
    } catch (error) {
      console.error('Failed to load workout template:', error);
      set({ error: (error as Error).message });
    }
  },

  addExercise: async (data: NewWorkoutExercise) => {
    try {
      const exercise = await workoutExercisesRepo.create(data);
      const sessionTypeId = data.activityId; // Note: uses activityId for backwards compatibility
      const currentExercises = get().workoutTemplates[sessionTypeId] || [];
      set({
        workoutTemplates: {
          ...get().workoutTemplates,
          [sessionTypeId]: [...currentExercises, exercise],
        },
      });
      return exercise;
    } catch (error) {
      console.error('Failed to add exercise:', error);
      throw error;
    }
  },

  updateExercise: async (id: string, updates: Partial<NewWorkoutExercise>) => {
    try {
      await workoutExercisesRepo.update(id, updates);
      const updated = await workoutExercisesRepo.getById(id);
      if (updated) {
        const sessionTypeId = updated.activityId;
        const currentExercises = get().workoutTemplates[sessionTypeId] || [];
        set({
          workoutTemplates: {
            ...get().workoutTemplates,
            [sessionTypeId]: currentExercises.map(e => (e.id === id ? updated : e)),
          },
        });
      }
    } catch (error) {
      console.error('Failed to update exercise:', error);
      throw error;
    }
  },

  removeExercise: async (id: string, sessionTypeId: string) => {
    try {
      await workoutExercisesRepo.delete(id);
      const currentExercises = get().workoutTemplates[sessionTypeId] || [];
      set({
        workoutTemplates: {
          ...get().workoutTemplates,
          [sessionTypeId]: currentExercises.filter(e => e.id !== id),
        },
      });
    } catch (error) {
      console.error('Failed to remove exercise:', error);
      throw error;
    }
  },

  reorderExercises: async (sessionTypeId: string, orderedIds: string[]) => {
    try {
      await workoutExercisesRepo.reorder(sessionTypeId, orderedIds);
      await get().loadWorkoutTemplate(sessionTypeId);
    } catch (error) {
      console.error('Failed to reorder exercises:', error);
      throw error;
    }
  },

  // ==================== SESSION LOGGING ACTIONS ====================

  loadSessionLogs: async () => {
    try {
      const sessionLogs = await sessionLogsRepo.getCurrentWeek();
      set({ sessionLogs });
    } catch (error) {
      console.error('Failed to load session logs:', error);
      set({ error: (error as Error).message });
    }
  },

  logSession: async (
    sessionTypeId: string,
    durationMinutes: number,
    perceivedEffort: number,
    notes?: string,
    exerciseResults?: ExerciseResult[],
    taskId?: string
  ) => {
    try {
      const log = await sessionLogsRepo.logNow(
        sessionTypeId,
        durationMinutes,
        perceivedEffort,
        notes,
        exerciseResults,
        taskId
      );
      set({ sessionLogs: [log, ...get().sessionLogs] });
      return log;
    } catch (error) {
      console.error('Failed to log session:', error);
      throw error;
    }
  },

  deleteSessionLog: async (id: string) => {
    try {
      await sessionLogsRepo.delete(id);
      const sessionLogs = get().sessionLogs.filter(l => l.id !== id);
      set({ sessionLogs });
    } catch (error) {
      console.error('Failed to delete session log:', error);
      throw error;
    }
  },

  // ==================== SELECTORS ====================

  getSportById: (id: string) => {
    return get().sports.find(s => s.id === id);
  },

  getSessionTypeById: (id: string) => {
    return get().sessionTypes.find(st => st.id === id);
  },

  getSessionTypesBySport: (sportId: string) => {
    return get().sessionTypes.filter(st => st.sportId === sportId);
  },

  getGoalForSessionType: (sessionTypeId: string) => {
    return get().exerciseGoals.find(g => g.sessionTypeId === sessionTypeId) ?? null;
  },

  getClassesForSessionType: (sessionTypeId: string) => {
    return get().classOptions.filter(c => c.activityId === sessionTypeId || (c as any).sessionTypeId === sessionTypeId);
  },

  getExercisesForSessionType: (sessionTypeId: string) => {
    return get().workoutTemplates[sessionTypeId] || [];
  },

  getSessionTypeWithInheritedProps: (id: string) => {
    const { sessionTypes, sports } = get();
    const sessionType = sessionTypes.find(st => st.id === id);
    if (!sessionType) return undefined;

    const sport = sports.find(s => s.id === sessionType.sportId);
    return {
      ...sessionType,
      effectiveIcon: sessionType.icon ?? sport?.icon ?? null,
      effectiveColor: sessionType.color ?? sport?.color ?? null,
    };
  },

  getMinimumsTotal: (sportId: string) => {
    const { sessionTypes, exerciseGoals } = get();
    const sportSessionTypes = sessionTypes.filter(st => st.sportId === sportId && st.isActive);
    let total = 0;
    for (const st of sportSessionTypes) {
      const goal = exerciseGoals.find(g => g.sessionTypeId === st.id && g.isActive);
      if (goal) {
        total += goal.minPerWeek;
      }
    }
    return total;
  },

  getAvailableMinimumSlots: (sportId: string, excludeSessionTypeId?: string) => {
    const { sports, sessionTypes, exerciseGoals } = get();
    const sport = sports.find(s => s.id === sportId);
    if (!sport || sport.weeklyGoal === null || sport.weeklyGoal === undefined) {
      return Infinity; // No limit if no sport goal set
    }
    if (sport.weeklyGoal === 0) {
      return 0; // Can only set 0 if sport goal is 0
    }

    const sportSessionTypes = sessionTypes.filter(st => st.sportId === sportId && st.isActive);
    let currentTotal = 0;
    for (const st of sportSessionTypes) {
      if (excludeSessionTypeId && st.id === excludeSessionTypeId) continue;
      const goal = exerciseGoals.find(g => g.sessionTypeId === st.id && g.isActive);
      if (goal) {
        currentTotal += goal.minPerWeek;
      }
    }

    return sport.weeklyGoal - currentTotal;
  },

  // ==================== PROGRESS TRACKING ====================

  getWeeklyProgress: () => {
    const { sports, sessionTypes, exerciseGoals, sessionLogs } = get();

    // Count completed sessions per session type
    const sessionTypeCompletions: Record<string, number> = {};
    for (const log of sessionLogs) {
      sessionTypeCompletions[log.sessionTypeId] = (sessionTypeCompletions[log.sessionTypeId] || 0) + 1;
    }

    // Build progress per sport (using sport-level goals)
    const progress: SportProgress[] = [];
    const activeSports = sports.filter(s => s.isActive);

    for (const sport of activeSports) {
      const sportSessionTypes = sessionTypes.filter(st => st.sportId === sport.id && st.isActive);

      // Calculate total completed sessions for this sport
      let sportCompleted = 0;
      let minimumsTotal = 0;
      let minimumsMet = 0;
      const sessionTypeProgress: SessionTypeMinProgress[] = [];

      for (const st of sportSessionTypes) {
        const goal = exerciseGoals.find(g => g.sessionTypeId === st.id && g.isActive);
        const minRequired = goal?.minPerWeek ?? 0;
        const completed = sessionTypeCompletions[st.id] || 0;

        sportCompleted += completed;
        minimumsTotal += minRequired;

        const minSatisfied = completed >= minRequired || minRequired === 0;
        if (minRequired > 0 && minSatisfied) {
          minimumsMet++;
        }

        // Only add to breakdown if there's a minimum or completed sessions
        if (minRequired > 0 || completed > 0) {
          sessionTypeProgress.push({
            sessionTypeId: st.id,
            sessionTypeName: st.name,
            minRequired,
            completed,
            minSatisfied,
          });
        }
      }

      // Use sport's weeklyGoal if set, otherwise fall back to sum of minimums
      const sportGoal = sport.weeklyGoal ?? minimumsTotal;

      // Only include sports with a goal or completed sessions
      if (sportGoal > 0 || sportCompleted > 0) {
        progress.push({
          sportId: sport.id,
          sportName: sport.name,
          sportColor: sport.color,
          sportIcon: sport.icon,
          sportGoal,
          sportCompleted,
          sportPercentage: sportGoal > 0 ? Math.min(100, Math.round((sportCompleted / sportGoal) * 100)) : 100,
          minimumsTotal,
          minimumsMet,
          flexibleRemaining: Math.max(0, sportGoal - sportCompleted),
          sessionTypeProgress,
        });
      }
    }

    return progress;
  },

  getSessionTypeProgress: () => {
    const { sports, sessionTypes, exerciseGoals, sessionLogs } = get();

    // Count completed sessions per session type
    const sessionTypeCompletions: Record<string, number> = {};
    for (const log of sessionLogs) {
      sessionTypeCompletions[log.sessionTypeId] = (sessionTypeCompletions[log.sessionTypeId] || 0) + 1;
    }

    // Build progress per session type
    const progress: SessionTypeProgress[] = [];

    for (const st of sessionTypes.filter(st => st.isActive)) {
      const sport = sports.find(s => s.id === st.sportId);
      if (!sport || !sport.isActive) continue;

      const goal = exerciseGoals.find(g => g.sessionTypeId === st.id && g.isActive);
      const target = goal?.minPerWeek || 0;
      const completed = sessionTypeCompletions[st.id] || 0;

      if (target > 0 || completed > 0) {
        progress.push({
          sessionTypeId: st.id,
          sessionTypeName: st.name,
          sportId: sport.id,
          sportName: sport.name,
          color: st.color ?? sport.color,
          icon: st.icon ?? sport.icon,
          target,
          completed,
          percentage: target > 0 ? Math.min(100, Math.round((completed / target) * 100)) : 100,
        });
      }
    }

    return progress;
  },

  // ==================== INITIALIZATION ====================

  initialize: async () => {
    set({ loading: true, error: null });
    try {
      await Promise.all([
        get().loadSports(),
        get().loadSessionTypes(),
        get().loadGoals(),
        get().loadClassOptions(),
        get().loadUpcomingClasses(),
        get().loadSessionLogs(),
      ]);
      set({ loading: false });
    } catch (error) {
      console.error('Failed to initialize exercise store:', error);
      set({ error: (error as Error).message, loading: false });
    }
  },

  refresh: async () => {
    await get().initialize();
  },

  setSelectedSport: (id: string | null) => {
    set({ selectedSportId: id });
  },

  setSelectedSessionType: (id: string | null) => {
    set({ selectedSessionTypeId: id });
  },
}));
