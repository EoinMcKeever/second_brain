/**
 * Task Dependencies repository
 * Manages the relationships between tasks where one task depends on another
 */
import { db, nowISO } from '../db';
import { generateUuid } from '@/utils/uuid';
import type { TaskDependency, Task } from '@/types/models';

interface TaskDependencyRow {
  id: string;
  taskId: string;
  dependsOnTaskId: string;
  createdAt: string;
}

function mapRow(row: TaskDependencyRow): TaskDependency {
  return {
    id: row.id,
    taskId: row.taskId,
    dependsOnTaskId: row.dependsOnTaskId,
    createdAt: row.createdAt,
  };
}

export const taskDependenciesRepo = {
  /**
   * Get all dependencies for a task (tasks that must be completed first)
   */
  async getDependencies(taskId: string): Promise<TaskDependency[]> {
    const rows = await db.query<TaskDependencyRow>(
      'SELECT * FROM task_dependencies WHERE taskId = ? ORDER BY createdAt ASC',
      [taskId]
    );
    return rows.map(mapRow);
  },

  /**
   * Get all dependents of a task (tasks that depend on this one)
   */
  async getDependents(taskId: string): Promise<TaskDependency[]> {
    const rows = await db.query<TaskDependencyRow>(
      'SELECT * FROM task_dependencies WHERE dependsOnTaskId = ? ORDER BY createdAt ASC',
      [taskId]
    );
    return rows.map(mapRow);
  },

  /**
   * Get the actual Task objects that a task depends on
   */
  async getDependencyTasks(taskId: string): Promise<Task[]> {
    const rows = await db.query<any>(
      `SELECT t.* FROM tasks t
       INNER JOIN task_dependencies td ON t.id = td.dependsOnTaskId
       WHERE td.taskId = ?
       ORDER BY t.createdAt ASC`,
      [taskId]
    );
    // Map task rows (reusing logic from tasksRepo)
    return rows.map((row: any) => ({
      id: row.id,
      sectionId: row.sectionId,
      goalId: row.goalId,
      parentTaskId: row.parentTaskId,
      sortIndex: row.sortIndex,
      title: row.title,
      description: row.description,
      status: row.status,
      priority: row.priority,
      effort: row.effort,
      durationMinutes: row.durationMinutes,
      dueDate: row.dueDate,
      scheduledStart: row.scheduledStart,
      scheduledEnd: row.scheduledEnd,
      energyLevel: row.energyLevel,
      timeWindowStart: row.timeWindowStart,
      timeWindowEnd: row.timeWindowEnd,
      reminderEnabled: row.reminderEnabled === 1,
      reminderOffsetMinutes: row.reminderOffsetMinutes,
      reminderNotificationId: row.reminderNotificationId,
      isArchived: row.isArchived === 1,
      archivedAt: row.archivedAt,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      // Scheduling optimization fields
      taskType: row.taskType,
      customTypeName: row.customTypeName,
      locationId: row.locationId,
      frequencyType: row.frequencyType,
      frequencyCount: row.frequencyCount,
      frequencyDays: row.frequencyDays ? JSON.parse(row.frequencyDays) : null,
      timeOfDayPreference: row.timeOfDayPreference,
      isFlexible: row.isFlexible === 1,
      mustStartAfter: row.mustStartAfter,
      mustEndBefore: row.mustEndBefore,
      canBeSplit: row.canBeSplit === 1,
      minSessionMinutes: row.minSessionMinutes,
      sessionTypeId: row.sessionTypeId,
    }));
  },

  /**
   * Add a dependency between two tasks
   * @param taskId - The task that has the dependency
   * @param dependsOnTaskId - The task that must be completed first
   */
  async addDependency(taskId: string, dependsOnTaskId: string): Promise<TaskDependency> {
    // Prevent self-dependency
    if (taskId === dependsOnTaskId) {
      throw new Error('A task cannot depend on itself');
    }

    // Check for circular dependency
    const wouldCreateCycle = await taskDependenciesRepo.wouldCreateCycle(taskId, dependsOnTaskId);
    if (wouldCreateCycle) {
      throw new Error('Adding this dependency would create a circular dependency');
    }

    const now = nowISO();
    const id = generateUuid();

    await db.execute(
      `INSERT OR IGNORE INTO task_dependencies (id, taskId, dependsOnTaskId, createdAt)
       VALUES (?, ?, ?, ?)`,
      [id, taskId, dependsOnTaskId, now]
    );

    return {
      id,
      taskId,
      dependsOnTaskId,
      createdAt: now,
    };
  },

  /**
   * Remove a dependency between two tasks
   */
  async removeDependency(taskId: string, dependsOnTaskId: string): Promise<void> {
    await db.execute(
      'DELETE FROM task_dependencies WHERE taskId = ? AND dependsOnTaskId = ?',
      [taskId, dependsOnTaskId]
    );
  },

  /**
   * Remove all dependencies for a task
   */
  async removeAllDependencies(taskId: string): Promise<void> {
    await db.execute(
      'DELETE FROM task_dependencies WHERE taskId = ?',
      [taskId]
    );
  },

  /**
   * Set the dependencies for a task (replaces existing)
   */
  async setDependencies(taskId: string, dependsOnTaskIds: string[]): Promise<void> {
    // Remove existing dependencies
    await taskDependenciesRepo.removeAllDependencies(taskId);

    // Add new dependencies
    for (const dependsOnTaskId of dependsOnTaskIds) {
      if (dependsOnTaskId !== taskId) {
        await taskDependenciesRepo.addDependency(taskId, dependsOnTaskId);
      }
    }
  },

  /**
   * Check if a task can be completed (all dependencies are done)
   */
  async canComplete(taskId: string): Promise<{ canComplete: boolean; blockingTasks: Task[] }> {
    const blockingTasks = await db.query<any>(
      `SELECT t.* FROM tasks t
       INNER JOIN task_dependencies td ON t.id = td.dependsOnTaskId
       WHERE td.taskId = ? AND t.status != 'done'
       ORDER BY t.createdAt ASC`,
      [taskId]
    );

    const mappedTasks: Task[] = blockingTasks.map((row: any) => ({
      id: row.id,
      sectionId: row.sectionId,
      goalId: row.goalId,
      parentTaskId: row.parentTaskId,
      sortIndex: row.sortIndex,
      title: row.title,
      description: row.description,
      status: row.status,
      priority: row.priority,
      effort: row.effort,
      durationMinutes: row.durationMinutes,
      dueDate: row.dueDate,
      scheduledStart: row.scheduledStart,
      scheduledEnd: row.scheduledEnd,
      energyLevel: row.energyLevel,
      timeWindowStart: row.timeWindowStart,
      timeWindowEnd: row.timeWindowEnd,
      reminderEnabled: row.reminderEnabled === 1,
      reminderOffsetMinutes: row.reminderOffsetMinutes,
      reminderNotificationId: row.reminderNotificationId,
      isArchived: row.isArchived === 1,
      archivedAt: row.archivedAt,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      // Scheduling optimization fields
      taskType: row.taskType,
      customTypeName: row.customTypeName,
      locationId: row.locationId,
      frequencyType: row.frequencyType,
      frequencyCount: row.frequencyCount,
      frequencyDays: row.frequencyDays ? JSON.parse(row.frequencyDays) : null,
      timeOfDayPreference: row.timeOfDayPreference,
      isFlexible: row.isFlexible === 1,
      mustStartAfter: row.mustStartAfter,
      mustEndBefore: row.mustEndBefore,
      canBeSplit: row.canBeSplit === 1,
      minSessionMinutes: row.minSessionMinutes,
      sessionTypeId: row.sessionTypeId,
    }));

    return {
      canComplete: mappedTasks.length === 0,
      blockingTasks: mappedTasks,
    };
  },

  /**
   * Check if adding a dependency would create a circular reference
   */
  async wouldCreateCycle(taskId: string, dependsOnTaskId: string): Promise<boolean> {
    // If dependsOnTaskId depends (directly or indirectly) on taskId, adding this would create a cycle
    const visited = new Set<string>();
    const queue = [dependsOnTaskId];

    while (queue.length > 0) {
      const current = queue.shift()!;
      if (current === taskId) {
        return true; // Cycle detected
      }
      if (visited.has(current)) {
        continue;
      }
      visited.add(current);

      // Get dependencies of current task
      const deps = await taskDependenciesRepo.getDependencies(current);
      for (const dep of deps) {
        queue.push(dep.dependsOnTaskId);
      }
    }

    return false;
  },

  /**
   * Get count of incomplete dependencies for a task
   */
  async getIncompleteDependencyCount(taskId: string): Promise<number> {
    const result = await db.queryFirst<{ count: number }>(
      `SELECT COUNT(*) as count FROM task_dependencies td
       INNER JOIN tasks t ON t.id = td.dependsOnTaskId
       WHERE td.taskId = ? AND t.status != 'done'`,
      [taskId]
    );
    return result?.count ?? 0;
  },

  /**
   * Get dependency counts for multiple tasks at once (for efficient list rendering)
   */
  async getDependencyCountsForTasks(taskIds: string[]): Promise<Record<string, { total: number; incomplete: number }>> {
    if (taskIds.length === 0) return {};

    const placeholders = taskIds.map(() => '?').join(',');

    // Get total dependency counts
    const totalCounts = await db.query<{ taskId: string; count: number }>(
      `SELECT taskId, COUNT(*) as count FROM task_dependencies
       WHERE taskId IN (${placeholders})
       GROUP BY taskId`,
      taskIds
    );

    // Get incomplete dependency counts
    const incompleteCounts = await db.query<{ taskId: string; count: number }>(
      `SELECT td.taskId, COUNT(*) as count FROM task_dependencies td
       INNER JOIN tasks t ON t.id = td.dependsOnTaskId
       WHERE td.taskId IN (${placeholders}) AND t.status != 'done'
       GROUP BY td.taskId`,
      taskIds
    );

    const result: Record<string, { total: number; incomplete: number }> = {};

    // Initialize all tasks with zero counts
    for (const taskId of taskIds) {
      result[taskId] = { total: 0, incomplete: 0 };
    }

    // Fill in total counts
    for (const row of totalCounts) {
      result[row.taskId].total = row.count;
    }

    // Fill in incomplete counts
    for (const row of incompleteCounts) {
      result[row.taskId].incomplete = row.count;
    }

    return result;
  },
};
