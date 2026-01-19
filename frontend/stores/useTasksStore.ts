import { create } from 'zustand';
import { tasksRepo, taskDependenciesRepo } from '@/services/database/repos';
import type { Task, NewTask, TodoFilter } from '@/types/models';
import { useNotesStore } from './useNotesStore';

interface DependencyInfo {
  total: number;
  incomplete: number;
}

interface TasksStore {
  tasks: Task[];
  tasksBySection: Record<string, Task[]>;
  tasksByGoal: Record<string, Task[]>;
  subtasks: Record<string, Task[]>;
  filteredTasks: Task[];
  currentFilter: TodoFilter;
  loading: boolean;
  error: string | null;

  // Archive state
  archivedTasks: Task[];
  archivedTasksBySection: Record<string, Task[]>;

  // Dependency state
  taskDependencies: Record<string, Task[]>;  // taskId -> tasks it depends on
  dependencyCounts: Record<string, DependencyInfo>;  // taskId -> count info

  // Actions
  loadTasks: () => Promise<void>;
  loadTasksForSection: (sectionId: string) => Promise<void>;
  loadTasksForGoal: (goalId: string) => Promise<void>;
  loadSubtasks: (parentTaskId: string) => Promise<void>;
  loadFilteredTasks: (filter: TodoFilter, sectionId?: string, priority?: number) => Promise<void>;
  createTask: (data: NewTask, dependsOnTaskIds?: string[]) => Promise<Task>;
  updateTask: (id: string, updates: Partial<NewTask>) => Promise<void>;
  toggleTaskComplete: (id: string) => Promise<{ task: Task | null; blocked: boolean; blockingTasks: Task[] }>;
  deleteTask: (id: string) => Promise<void>;
  moveTaskToSection: (taskId: string, sectionId: string) => Promise<void>;
  assignTaskToGoal: (taskId: string, goalId: string) => Promise<void>;
  getTaskById: (id: string) => Task | undefined;
  fetchTaskById: (id: string) => Promise<Task | null>;
  getNextTasks: (limit?: number) => Promise<Task[]>;
  getAgendaTasks: (startISO: string, endISO: string) => Promise<Task[]>;
  getUnscheduledTodoTasks: () => Task[];

  // Archive actions
  loadArchivedTasks: () => Promise<void>;
  loadArchivedTasksForSection: (sectionId: string) => Promise<void>;
  archiveTask: (id: string) => Promise<void>;
  unarchiveTask: (id: string) => Promise<void>;

  // Complete task (check dependencies, then archive)
  completeTask: (id: string) => Promise<{ completed: boolean; blocked: boolean; blockingTasks: Task[]; recurring?: boolean; nextDate?: string | null }>;

  // Dependency actions
  loadDependencies: (taskId: string) => Promise<void>;
  loadDependencyCountsForTasks: (taskIds: string[]) => Promise<void>;
  addDependency: (taskId: string, dependsOnTaskId: string) => Promise<void>;
  removeDependency: (taskId: string, dependsOnTaskId: string) => Promise<void>;
  setDependencies: (taskId: string, dependsOnTaskIds: string[]) => Promise<void>;
  canCompleteTask: (taskId: string) => Promise<{ canComplete: boolean; blockingTasks: Task[] }>;
}

export const useTasksStore = create<TasksStore>((set, get) => ({
  tasks: [],
  tasksBySection: {},
  tasksByGoal: {},
  subtasks: {},
  filteredTasks: [],
  currentFilter: 'today',
  loading: false,
  error: null,
  archivedTasks: [],
  archivedTasksBySection: {},
  taskDependencies: {},
  dependencyCounts: {},

  loadTasks: async () => {
    set({ loading: true, error: null });
    try {
      const tasks = await tasksRepo.getAll();
      set({ tasks, loading: false });
    } catch (error) {
      set({ error: (error as Error).message, loading: false });
      console.error('Failed to load tasks:', error);
    }
  },

  loadTasksForSection: async (sectionId: string) => {
    try {
      const tasks = await tasksRepo.getTasksForSection(sectionId);
      set({
        tasksBySection: {
          ...get().tasksBySection,
          [sectionId]: tasks,
        },
      });
    } catch (error) {
      console.error('Failed to load tasks for section:', error);
    }
  },

  loadTasksForGoal: async (goalId: string) => {
    try {
      const tasks = await tasksRepo.getTasksForGoal(goalId);
      set({
        tasksByGoal: {
          ...get().tasksByGoal,
          [goalId]: tasks,
        },
      });
    } catch (error) {
      console.error('Failed to load tasks for goal:', error);
    }
  },

  loadSubtasks: async (parentTaskId: string) => {
    try {
      const subtasks = await tasksRepo.getSubtasks(parentTaskId);
      set({
        subtasks: {
          ...get().subtasks,
          [parentTaskId]: subtasks,
        },
      });
    } catch (error) {
      console.error('Failed to load subtasks:', error);
    }
  },

  loadFilteredTasks: async (filter: TodoFilter, sectionId?: string, priority?: number) => {
    set({ loading: true, currentFilter: filter });
    try {
      const tasks = await tasksRepo.getTodoFiltered(filter, sectionId, priority);
      set({ filteredTasks: tasks, loading: false });
    } catch (error) {
      set({ error: (error as Error).message, loading: false });
      console.error('Failed to load filtered tasks:', error);
    }
  },

  createTask: async (data: NewTask, dependsOnTaskIds?: string[]) => {
    try {
      const task = await tasksRepo.create(data);

      // Add dependencies if specified
      if (dependsOnTaskIds && dependsOnTaskIds.length > 0) {
        await taskDependenciesRepo.setDependencies(task.id, dependsOnTaskIds);
      }

      set({ tasks: [task, ...get().tasks] });

      // Update section cache
      const sectionTasks = get().tasksBySection[data.sectionId];
      if (sectionTasks && !data.parentTaskId) {
        set({
          tasksBySection: {
            ...get().tasksBySection,
            [data.sectionId]: [task, ...sectionTasks],
          },
        });
      }

      // Update goal cache
      if (data.goalId) {
        const goalTasks = get().tasksByGoal[data.goalId];
        if (goalTasks && !data.parentTaskId) {
          set({
            tasksByGoal: {
              ...get().tasksByGoal,
              [data.goalId]: [task, ...goalTasks],
            },
          });
        }
      }

      // Update subtasks cache
      if (data.parentTaskId) {
        const parentSubtasks = get().subtasks[data.parentTaskId] || [];
        set({
          subtasks: {
            ...get().subtasks,
            [data.parentTaskId]: [task, ...parentSubtasks],
          },
        });
      }

      return task;
    } catch (error) {
      console.error('Failed to create task:', error);
      throw error;
    }
  },

  updateTask: async (id: string, updates: Partial<NewTask>) => {
    try {
      await tasksRepo.update(id, updates);

      // Fetch the updated task from DB to get the final state (including any calculated fields)
      const freshTask = await tasksRepo.getById(id);
      if (!freshTask) return;

      // Update all in-memory caches with the fresh task
      set({
        tasks: get().tasks.map(t => (t.id === id ? freshTask : t)),
        filteredTasks: get().filteredTasks.map(t => (t.id === id ? freshTask : t)),
      });

      // Update tasksBySection cache if the task is there
      const sectionId = freshTask.sectionId;
      if (get().tasksBySection[sectionId]) {
        set({
          tasksBySection: {
            ...get().tasksBySection,
            [sectionId]: get().tasksBySection[sectionId].map(t => (t.id === id ? freshTask : t)),
          },
        });
      }

      // Handle section change - remove from old section cache
      if (updates.sectionId) {
        const oldSectionTasks = Object.entries(get().tasksBySection).find(
          ([secId, tasks]) => secId !== sectionId && tasks.some(t => t.id === id)
        );
        if (oldSectionTasks) {
          const [oldSectionId] = oldSectionTasks;
          set({
            tasksBySection: {
              ...get().tasksBySection,
              [oldSectionId]: get().tasksBySection[oldSectionId].filter(t => t.id !== id),
            },
          });
        }
      }
    } catch (error) {
      console.error('Failed to update task:', error);
      throw error;
    }
  },

  toggleTaskComplete: async (id: string) => {
    try {
      const existingTask = get().getTaskById(id);

      // If trying to mark as complete, check dependencies first
      if (existingTask && existingTask.status === 'todo') {
        const { canComplete, blockingTasks } = await taskDependenciesRepo.canComplete(id);
        if (!canComplete) {
          return { task: null, blocked: true, blockingTasks };
        }
      }

      const task = await tasksRepo.toggleComplete(id);
      if (task) {
        set({
          tasks: get().tasks.map(t => (t.id === id ? task : t)),
          filteredTasks: get().filteredTasks.map(t => (t.id === id ? task : t)),
        });

        // Refresh dependency counts since completing this task may unblock others
        const allTaskIds = get().tasks.map(t => t.id);
        if (allTaskIds.length > 0) {
          await get().loadDependencyCountsForTasks(allTaskIds);
        }
      }
      return { task, blocked: false, blockingTasks: [] };
    } catch (error) {
      console.error('Failed to toggle task complete:', error);
      throw error;
    }
  },

  deleteTask: async (id: string) => {
    try {
      const task = get().getTaskById(id);
      await tasksRepo.delete(id);

      // Notify notes store that this task was deleted
      // (database sets taskId to NULL via ON DELETE SET NULL)
      useNotesStore.getState().onTaskDeleted(id);

      set({
        tasks: get().tasks.filter(t => t.id !== id),
        filteredTasks: get().filteredTasks.filter(t => t.id !== id),
      });

      // Clear from caches
      if (task) {
        if (get().tasksBySection[task.sectionId]) {
          set({
            tasksBySection: {
              ...get().tasksBySection,
              [task.sectionId]: get().tasksBySection[task.sectionId].filter(t => t.id !== id),
            },
          });
        }
        if (task.goalId && get().tasksByGoal[task.goalId]) {
          set({
            tasksByGoal: {
              ...get().tasksByGoal,
              [task.goalId]: get().tasksByGoal[task.goalId].filter(t => t.id !== id),
            },
          });
        }
        if (task.parentTaskId && get().subtasks[task.parentTaskId]) {
          set({
            subtasks: {
              ...get().subtasks,
              [task.parentTaskId]: get().subtasks[task.parentTaskId].filter(t => t.id !== id),
            },
          });
        }
      }
    } catch (error) {
      console.error('Failed to delete task:', error);
      throw error;
    }
  },

  moveTaskToSection: async (taskId: string, sectionId: string) => {
    try {
      await tasksRepo.moveToSection(taskId, sectionId);
      // Reload tasks to refresh caches
      await get().loadTasks();
    } catch (error) {
      console.error('Failed to move task to section:', error);
      throw error;
    }
  },

  assignTaskToGoal: async (taskId: string, goalId: string) => {
    try {
      await tasksRepo.assignToGoal(taskId, goalId);
      await get().loadTasks();
    } catch (error) {
      console.error('Failed to assign task to goal:', error);
      throw error;
    }
  },

  getTaskById: (id: string) => {
    // Search both active and archived tasks
    return get().tasks.find(t => t.id === id) || get().archivedTasks.find(t => t.id === id);
  },

  fetchTaskById: async (id: string) => {
    // First check in-memory
    const cached = get().getTaskById(id);
    if (cached) return cached;

    // Fetch from database
    try {
      const task = await tasksRepo.getById(id);
      return task;
    } catch (error) {
      console.error('Failed to fetch task by id:', error);
      return null;
    }
  },

  getNextTasks: async (limit = 6) => {
    try {
      return await tasksRepo.getNextTasks(limit);
    } catch (error) {
      console.error('Failed to get next tasks:', error);
      return [];
    }
  },

  getAgendaTasks: async (startISO: string, endISO: string) => {
    try {
      return await tasksRepo.getAgendaRange(startISO, endISO);
    } catch (error) {
      console.error('Failed to get agenda tasks:', error);
      return [];
    }
  },

  getUnscheduledTodoTasks: () => {
    return get().tasks.filter(t =>
      t.status === 'todo' &&
      !t.isArchived &&
      !t.scheduledStart
    );
  },

  // Dependency methods
  loadDependencies: async (taskId: string) => {
    try {
      const dependencies = await taskDependenciesRepo.getDependencyTasks(taskId);
      set({
        taskDependencies: {
          ...get().taskDependencies,
          [taskId]: dependencies,
        },
      });
    } catch (error) {
      console.error('Failed to load dependencies:', error);
    }
  },

  loadDependencyCountsForTasks: async (taskIds: string[]) => {
    try {
      const counts = await taskDependenciesRepo.getDependencyCountsForTasks(taskIds);
      set({
        dependencyCounts: {
          ...get().dependencyCounts,
          ...counts,
        },
      });
    } catch (error) {
      console.error('Failed to load dependency counts:', error);
    }
  },

  addDependency: async (taskId: string, dependsOnTaskId: string) => {
    try {
      await taskDependenciesRepo.addDependency(taskId, dependsOnTaskId);
      await get().loadDependencies(taskId);
      // Refresh counts
      await get().loadDependencyCountsForTasks([taskId]);
    } catch (error) {
      console.error('Failed to add dependency:', error);
      throw error;
    }
  },

  removeDependency: async (taskId: string, dependsOnTaskId: string) => {
    try {
      await taskDependenciesRepo.removeDependency(taskId, dependsOnTaskId);
      await get().loadDependencies(taskId);
      // Refresh counts
      await get().loadDependencyCountsForTasks([taskId]);
    } catch (error) {
      console.error('Failed to remove dependency:', error);
      throw error;
    }
  },

  setDependencies: async (taskId: string, dependsOnTaskIds: string[]) => {
    try {
      await taskDependenciesRepo.setDependencies(taskId, dependsOnTaskIds);
      await get().loadDependencies(taskId);
      // Refresh counts
      await get().loadDependencyCountsForTasks([taskId]);
    } catch (error) {
      console.error('Failed to set dependencies:', error);
      throw error;
    }
  },

  canCompleteTask: async (taskId: string) => {
    try {
      return await taskDependenciesRepo.canComplete(taskId);
    } catch (error) {
      console.error('Failed to check if task can complete:', error);
      return { canComplete: true, blockingTasks: [] };
    }
  },

  // Archive methods
  loadArchivedTasks: async () => {
    try {
      const archivedTasks = await tasksRepo.getArchivedTasks();
      set({ archivedTasks });
    } catch (error) {
      console.error('Failed to load archived tasks:', error);
    }
  },

  loadArchivedTasksForSection: async (sectionId: string) => {
    try {
      const tasks = await tasksRepo.getArchivedTasksForSection(sectionId);
      set({
        archivedTasksBySection: {
          ...get().archivedTasksBySection,
          [sectionId]: tasks,
        },
      });
    } catch (error) {
      console.error('Failed to load archived tasks for section:', error);
    }
  },

  archiveTask: async (id: string) => {
    try {
      const task = get().getTaskById(id);
      await tasksRepo.archive(id);

      // Remove from active caches
      set({
        tasks: get().tasks.filter(t => t.id !== id),
        filteredTasks: get().filteredTasks.filter(t => t.id !== id),
      });

      if (task) {
        if (get().tasksBySection[task.sectionId]) {
          set({
            tasksBySection: {
              ...get().tasksBySection,
              [task.sectionId]: get().tasksBySection[task.sectionId].filter(t => t.id !== id),
            },
          });
        }
        if (task.goalId && get().tasksByGoal[task.goalId]) {
          set({
            tasksByGoal: {
              ...get().tasksByGoal,
              [task.goalId]: get().tasksByGoal[task.goalId].filter(t => t.id !== id),
            },
          });
        }
      }

      // Reload archived tasks
      await get().loadArchivedTasks();
    } catch (error) {
      console.error('Failed to archive task:', error);
      throw error;
    }
  },

  unarchiveTask: async (id: string) => {
    try {
      const task = get().archivedTasks.find(t => t.id === id);
      await tasksRepo.unarchive(id);

      // Remove from archived caches
      set({
        archivedTasks: get().archivedTasks.filter(t => t.id !== id),
      });

      if (task) {
        if (get().archivedTasksBySection[task.sectionId]) {
          set({
            archivedTasksBySection: {
              ...get().archivedTasksBySection,
              [task.sectionId]: get().archivedTasksBySection[task.sectionId].filter(t => t.id !== id),
            },
          });
        }
      }

      // Reload active tasks
      await get().loadTasks();
    } catch (error) {
      console.error('Failed to unarchive task:', error);
      throw error;
    }
  },

  // Complete a task: check dependencies, handle recurring, or archive
  completeTask: async (id: string) => {
    try {
      // Always fetch fresh from database to get latest frequencyType and other fields
      const task = await tasksRepo.getById(id);
      if (!task) {
        return { completed: false, blocked: false, blockingTasks: [] };
      }

      // Check dependencies first
      const { canComplete, blockingTasks } = await taskDependenciesRepo.canComplete(id);
      if (!canComplete) {
        return { completed: false, blocked: true, blockingTasks };
      }

      // Check if this is a recurring task
      if (task.frequencyType !== 'once') {
        // For recurring tasks, schedule the next occurrence instead of archiving
        const updatedTask = await tasksRepo.completeRecurring(id);
        if (updatedTask) {
          // Update the task in state with the new occurrence date
          set({
            tasks: get().tasks.map(t => (t.id === id ? updatedTask : t)),
            filteredTasks: get().filteredTasks.filter(t => t.id !== id), // Remove from current filter view
          });

          // Invalidate section cache
          if (get().tasksBySection[task.sectionId]) {
            const { [task.sectionId]: _, ...rest } = get().tasksBySection;
            set({ tasksBySection: rest });
          }

          return {
            completed: true,
            blocked: false,
            blockingTasks: [],
            recurring: true,
            nextDate: updatedTask.dueDate
          };
        }
      }

      // Non-recurring task: Mark as done and archive
      await tasksRepo.update(id, { status: 'done' });

      // Archive the task - this removes it from all active caches
      await tasksRepo.archive(id);

      // Remove from active caches (in case task was found from DB, not memory)
      set({
        tasks: get().tasks.filter(t => t.id !== id),
        filteredTasks: get().filteredTasks.filter(t => t.id !== id),
      });

      if (get().tasksBySection[task.sectionId]) {
        set({
          tasksBySection: {
            ...get().tasksBySection,
            [task.sectionId]: get().tasksBySection[task.sectionId].filter(t => t.id !== id),
          },
        });
      }

      if (task.goalId && get().tasksByGoal[task.goalId]) {
        set({
          tasksByGoal: {
            ...get().tasksByGoal,
            [task.goalId]: get().tasksByGoal[task.goalId].filter(t => t.id !== id),
          },
        });
      }

      return { completed: true, blocked: false, blockingTasks: [] };
    } catch (error) {
      console.error('Failed to complete task:', error);
      throw error;
    }
  },
}));
