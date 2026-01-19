/**
 * Tasks repository
 */
import { db, nowISO } from '../db';
import { generateUuid } from '@/utils/uuid';
import type { Task, NewTask, TaskStatus, EnergyLevel, TodoFilter, TaskType, FrequencyType, TimeOfDayPreference } from '@/types/models';

interface TaskRow {
  id: string;
  sectionId: string;
  goalId: string | null;
  parentTaskId: string | null;
  sortIndex: number;
  title: string;
  description: string | null;
  status: string;
  priority: number;
  effort: number;
  durationMinutes: number;
  dueDate: string | null;
  scheduledStart: string | null;
  scheduledEnd: string | null;
  energyLevel: string | null;
  timeWindowStart: string | null;
  timeWindowEnd: string | null;
  reminderEnabled: number;
  reminderOffsetMinutes: number;
  reminderNotificationId: string | null;
  isArchived: number;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  // New scheduling optimization fields
  taskType: string;
  customTypeName: string | null;
  locationId: string | null;
  frequencyType: string;
  frequencyCount: number;
  frequencyDays: string | null;
  timeOfDayPreference: string;
  isFlexible: number;
  mustStartAfter: string | null;
  mustEndBefore: string | null;
  canBeSplit: number;
  minSessionMinutes: number | null;
  sessionTypeId: string | null;
}

function mapRow(row: TaskRow): Task {
  return {
    id: row.id,
    sectionId: row.sectionId,
    goalId: row.goalId,
    parentTaskId: row.parentTaskId,
    sortIndex: row.sortIndex,
    title: row.title,
    description: row.description,
    status: row.status as TaskStatus,
    priority: row.priority,
    effort: row.effort,
    durationMinutes: row.durationMinutes,
    dueDate: row.dueDate,
    scheduledStart: row.scheduledStart,
    scheduledEnd: row.scheduledEnd,
    energyLevel: row.energyLevel as EnergyLevel | null,
    timeWindowStart: row.timeWindowStart,
    timeWindowEnd: row.timeWindowEnd,
    reminderEnabled: row.reminderEnabled === 1,
    reminderOffsetMinutes: row.reminderOffsetMinutes,
    reminderNotificationId: row.reminderNotificationId,
    isArchived: row.isArchived === 1,
    archivedAt: row.archivedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    // New scheduling optimization fields
    taskType: (row.taskType || 'general') as TaskType,
    customTypeName: row.customTypeName,
    locationId: row.locationId,
    frequencyType: (row.frequencyType || 'once') as FrequencyType,
    frequencyCount: row.frequencyCount || 1,
    frequencyDays: row.frequencyDays ? JSON.parse(row.frequencyDays) : null,
    timeOfDayPreference: (row.timeOfDayPreference || 'any') as TimeOfDayPreference,
    isFlexible: row.isFlexible === 1,
    mustStartAfter: row.mustStartAfter,
    mustEndBefore: row.mustEndBefore,
    canBeSplit: row.canBeSplit === 1,
    minSessionMinutes: row.minSessionMinutes,
    sessionTypeId: row.sessionTypeId,
  };
}

export const tasksRepo = {
  async getAll(): Promise<Task[]> {
    const rows = await db.query<TaskRow>(
      'SELECT * FROM tasks WHERE isArchived = 0 ORDER BY sortIndex ASC, createdAt DESC'
    );
    return rows.map(mapRow);
  },

  async getById(id: string): Promise<Task | null> {
    const row = await db.queryFirst<TaskRow>(
      'SELECT * FROM tasks WHERE id = ?',
      [id]
    );
    return row ? mapRow(row) : null;
  },

  async getTasksForSection(sectionId: string): Promise<Task[]> {
    const rows = await db.query<TaskRow>(
      `SELECT * FROM tasks
       WHERE sectionId = ? AND parentTaskId IS NULL AND isArchived = 0
       ORDER BY sortIndex ASC, createdAt DESC`,
      [sectionId]
    );
    return rows.map(mapRow);
  },

  async getTasksForGoal(goalId: string): Promise<Task[]> {
    const rows = await db.query<TaskRow>(
      `SELECT * FROM tasks
       WHERE goalId = ? AND parentTaskId IS NULL AND isArchived = 0
       ORDER BY sortIndex ASC, createdAt DESC`,
      [goalId]
    );
    return rows.map(mapRow);
  },

  async getSubtasks(parentTaskId: string): Promise<Task[]> {
    const rows = await db.query<TaskRow>(
      `SELECT * FROM tasks
       WHERE parentTaskId = ? AND isArchived = 0
       ORDER BY sortIndex ASC, createdAt DESC`,
      [parentTaskId]
    );
    return rows.map(mapRow);
  },

  async getTodoFiltered(
    filter: TodoFilter,
    sectionId?: string,
    priority?: number
  ): Promise<Task[]> {
    const conditions: string[] = ["status = 'todo'", 'parentTaskId IS NULL', 'isArchived = 0'];
    const params: any[] = [];

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayISO = today.toISOString();

    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowISO = tomorrow.toISOString();

    switch (filter) {
      case 'today':
        // Show tasks due today OR tasks due before today (overdue) - so nothing is missed
        conditions.push(`(
          (scheduledStart IS NOT NULL AND scheduledStart < ?) OR
          (scheduledStart IS NULL AND dueDate IS NOT NULL AND dueDate < ?) OR
          (scheduledStart IS NULL AND dueDate IS NULL)
        )`);
        params.push(tomorrowISO, tomorrowISO);
        break;
      case 'upcoming':
        // Show tasks due tomorrow or later
        conditions.push(`(
          (scheduledStart IS NOT NULL AND scheduledStart >= ?) OR
          (scheduledStart IS NULL AND dueDate IS NOT NULL AND dueDate >= ?)
        )`);
        params.push(tomorrowISO, tomorrowISO);
        break;
      case 'overdue':
        // Show tasks that are past their due date
        conditions.push(`(
          (scheduledStart IS NOT NULL AND scheduledStart < ?) OR
          (scheduledStart IS NULL AND dueDate IS NOT NULL AND dueDate < ?)
        )`);
        params.push(todayISO, todayISO);
        break;
      case 'all':
        // No additional date filter - show all tasks
        break;
    }

    if (sectionId) {
      conditions.push('sectionId = ?');
      params.push(sectionId);
    }

    if (priority !== undefined) {
      conditions.push('priority = ?');
      params.push(priority);
    }

    // Sort: tasks with dates first (by date ASC), then tasks without dates (by priority, then creation date)
    const sql = `
      SELECT * FROM tasks
      WHERE ${conditions.join(' AND ')}
      ORDER BY
        CASE WHEN COALESCE(scheduledStart, dueDate) IS NULL THEN 1 ELSE 0 END,
        COALESCE(scheduledStart, dueDate) ASC,
        priority DESC,
        createdAt DESC
    `;

    const rows = await db.query<TaskRow>(sql, params);
    return rows.map(mapRow);
  },

  async getAgendaRange(startISO: string, endISO: string): Promise<Task[]> {
    const rows = await db.query<TaskRow>(
      `SELECT * FROM tasks
       WHERE status = 'todo' AND parentTaskId IS NULL AND isArchived = 0 AND (
         (scheduledStart IS NOT NULL AND scheduledStart >= ? AND scheduledStart < ?) OR
         (scheduledStart IS NULL AND dueDate IS NOT NULL AND dueDate >= ? AND dueDate < ?)
       )
       ORDER BY COALESCE(scheduledStart, dueDate) ASC, priority DESC`,
      [startISO, endISO, startISO, endISO]
    );
    return rows.map(mapRow);
  },

  async getNextTasks(limit: number = 6): Promise<Task[]> {
    const now = nowISO();
    const rows = await db.query<TaskRow>(
      `SELECT * FROM tasks
       WHERE status = 'todo' AND parentTaskId IS NULL AND isArchived = 0 AND (
         scheduledStart IS NOT NULL AND scheduledStart >= ?
         OR (scheduledStart IS NULL AND dueDate IS NOT NULL AND dueDate >= ?)
       )
       ORDER BY COALESCE(scheduledStart, dueDate) ASC
       LIMIT ?`,
      [now, now, limit]
    );
    return rows.map(mapRow);
  },

  async create(data: NewTask): Promise<Task> {
    const now = nowISO();
    const id = generateUuid();

    // Get max sortIndex for the section
    const maxResult = await db.queryFirst<{ maxSort: number | null }>(
      'SELECT MAX(sortIndex) as maxSort FROM tasks WHERE sectionId = ?',
      [data.sectionId]
    );
    const sortIndex = data.sortIndex ?? ((maxResult?.maxSort ?? -1) + 1);

    // For recurring tasks without a dueDate, calculate the initial due date
    let dueDate = data.dueDate;
    if (!dueDate && data.frequencyType && data.frequencyType !== 'once') {
      const initialDate = tasksRepo.calculateInitialDueDate(
        data.frequencyType,
        data.frequencyDays ?? null
      );
      if (initialDate) {
        dueDate = initialDate.toISOString();
      }
    }

    await db.execute(
      `INSERT INTO tasks (
        id, sectionId, goalId, parentTaskId, sortIndex, title, description,
        status, priority, effort, durationMinutes, dueDate, scheduledStart, scheduledEnd,
        energyLevel, timeWindowStart, timeWindowEnd,
        reminderEnabled, reminderOffsetMinutes, reminderNotificationId,
        isArchived, archivedAt, createdAt, updatedAt,
        taskType, customTypeName, locationId, frequencyType, frequencyCount, frequencyDays,
        timeOfDayPreference, isFlexible, mustStartAfter, mustEndBefore, canBeSplit, minSessionMinutes,
        sessionTypeId
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        data.sectionId,
        data.goalId ?? null,
        data.parentTaskId ?? null,
        sortIndex,
        data.title,
        data.description ?? null,
        data.status,
        data.priority,
        data.effort,
        data.durationMinutes,
        dueDate ?? null,
        data.scheduledStart ?? null,
        data.scheduledEnd ?? null,
        data.energyLevel ?? null,
        data.timeWindowStart ?? null,
        data.timeWindowEnd ?? null,
        data.reminderEnabled ? 1 : 0,
        data.reminderOffsetMinutes,
        data.reminderNotificationId ?? null,
        0, // isArchived
        null, // archivedAt
        now,
        now,
        // New scheduling fields
        data.taskType ?? 'general',
        data.customTypeName ?? null,
        data.locationId ?? null,
        data.frequencyType ?? 'once',
        data.frequencyCount ?? 1,
        data.frequencyDays ? JSON.stringify(data.frequencyDays) : null,
        data.timeOfDayPreference ?? 'any',
        data.isFlexible ? 1 : 0,
        data.mustStartAfter ?? null,
        data.mustEndBefore ?? null,
        data.canBeSplit ? 1 : 0,
        data.minSessionMinutes ?? null,
        data.sessionTypeId ?? null,
      ]
    );

    return {
      id,
      ...data,
      dueDate: dueDate ?? null,
      sortIndex,
      isArchived: false,
      archivedAt: null,
      createdAt: now,
      updatedAt: now,
    };
  },

  async update(id: string, updates: Partial<NewTask>): Promise<void> {
    // If changing to recurring without a dueDate, calculate initial date
    if (updates.frequencyType && updates.frequencyType !== 'once' && updates.dueDate === undefined) {
      const task = await tasksRepo.getById(id);
      if (task && !task.dueDate) {
        const initialDate = tasksRepo.calculateInitialDueDate(
          updates.frequencyType,
          updates.frequencyDays ?? task.frequencyDays ?? null
        );
        if (initialDate) {
          updates.dueDate = initialDate.toISOString();
        }
      }
    }

    const fields: string[] = [];
    const values: any[] = [];

    const fieldMap: Record<string, string> = {
      sectionId: 'sectionId',
      goalId: 'goalId',
      parentTaskId: 'parentTaskId',
      sortIndex: 'sortIndex',
      title: 'title',
      description: 'description',
      status: 'status',
      priority: 'priority',
      effort: 'effort',
      durationMinutes: 'durationMinutes',
      dueDate: 'dueDate',
      scheduledStart: 'scheduledStart',
      scheduledEnd: 'scheduledEnd',
      energyLevel: 'energyLevel',
      timeWindowStart: 'timeWindowStart',
      timeWindowEnd: 'timeWindowEnd',
      reminderOffsetMinutes: 'reminderOffsetMinutes',
      reminderNotificationId: 'reminderNotificationId',
      // New scheduling fields
      taskType: 'taskType',
      customTypeName: 'customTypeName',
      locationId: 'locationId',
      frequencyType: 'frequencyType',
      frequencyCount: 'frequencyCount',
      timeOfDayPreference: 'timeOfDayPreference',
      mustStartAfter: 'mustStartAfter',
      mustEndBefore: 'mustEndBefore',
      minSessionMinutes: 'minSessionMinutes',
      sessionTypeId: 'sessionTypeId',
    };

    for (const [key, col] of Object.entries(fieldMap)) {
      if ((updates as any)[key] !== undefined) {
        fields.push(`${col} = ?`);
        values.push((updates as any)[key]);
      }
    }

    // Handle boolean fields
    if (updates.reminderEnabled !== undefined) {
      fields.push('reminderEnabled = ?');
      values.push(updates.reminderEnabled ? 1 : 0);
    }
    if (updates.isFlexible !== undefined) {
      fields.push('isFlexible = ?');
      values.push(updates.isFlexible ? 1 : 0);
    }
    if (updates.canBeSplit !== undefined) {
      fields.push('canBeSplit = ?');
      values.push(updates.canBeSplit ? 1 : 0);
    }

    // Handle JSON array field
    if (updates.frequencyDays !== undefined) {
      fields.push('frequencyDays = ?');
      values.push(updates.frequencyDays ? JSON.stringify(updates.frequencyDays) : null);
    }

    if (fields.length === 0) return;

    fields.push('updatedAt = ?');
    values.push(nowISO());
    values.push(id);

    await db.execute(
      `UPDATE tasks SET ${fields.join(', ')} WHERE id = ?`,
      values
    );
  },

  async toggleComplete(id: string): Promise<Task | null> {
    const task = await tasksRepo.getById(id);
    if (!task) return null;

    const newStatus: TaskStatus = task.status === 'todo' ? 'done' : 'todo';
    await tasksRepo.update(id, { status: newStatus });

    return { ...task, status: newStatus, updatedAt: nowISO() };
  },

  async delete(id: string): Promise<void> {
    // Subtasks will cascade delete due to foreign key
    await db.execute('DELETE FROM tasks WHERE id = ?', [id]);
  },

  async moveToSection(taskId: string, sectionId: string): Promise<void> {
    await tasksRepo.update(taskId, { sectionId, goalId: null });
  },

  async assignToGoal(taskId: string, goalId: string): Promise<void> {
    await tasksRepo.update(taskId, { goalId });
  },

  // Archive methods
  async getArchivedTasks(): Promise<Task[]> {
    const rows = await db.query<TaskRow>(
      'SELECT * FROM tasks WHERE isArchived = 1 ORDER BY archivedAt DESC'
    );
    return rows.map(mapRow);
  },

  async getArchivedTasksForSection(sectionId: string): Promise<Task[]> {
    const rows = await db.query<TaskRow>(
      `SELECT * FROM tasks
       WHERE sectionId = ? AND isArchived = 1 AND parentTaskId IS NULL
       ORDER BY archivedAt DESC`,
      [sectionId]
    );
    return rows.map(mapRow);
  },

  async archive(id: string): Promise<void> {
    const now = nowISO();
    await db.execute(
      'UPDATE tasks SET isArchived = 1, archivedAt = ?, updatedAt = ? WHERE id = ?',
      [now, now, id]
    );
    // Also archive subtasks
    await db.execute(
      'UPDATE tasks SET isArchived = 1, archivedAt = ?, updatedAt = ? WHERE parentTaskId = ?',
      [now, now, id]
    );
  },

  async unarchive(id: string): Promise<void> {
    const now = nowISO();
    await db.execute(
      'UPDATE tasks SET isArchived = 0, archivedAt = NULL, updatedAt = ? WHERE id = ?',
      [now, id]
    );
    // Also unarchive subtasks
    await db.execute(
      'UPDATE tasks SET isArchived = 0, archivedAt = NULL, updatedAt = ? WHERE parentTaskId = ?',
      [now, id]
    );
  },

  /**
   * Calculate the initial due date for a new recurring task
   * Returns the first applicable date (today if it matches, otherwise next occurrence)
   */
  calculateInitialDueDate(frequencyType: FrequencyType, frequencyDays: number[] | null, fromDate: Date = new Date()): Date | null {
    if (frequencyType === 'once') {
      return null;
    }

    const today = new Date(fromDate);
    today.setHours(0, 0, 0, 0);
    const currentDay = today.getDay();

    if (frequencyType === 'daily') {
      // Daily tasks start today
      return today;
    }

    if ((frequencyType === 'weekly' || frequencyType === 'custom') && frequencyDays && frequencyDays.length > 0) {
      // Check if today is one of the days
      if (frequencyDays.includes(currentDay)) {
        return today;
      }
      // Find the next occurrence day
      const sortedDays = [...frequencyDays].sort((a, b) => a - b);
      for (let i = 1; i <= 7; i++) {
        const checkDay = (currentDay + i) % 7;
        if (sortedDays.includes(checkDay)) {
          const next = new Date(today);
          next.setDate(next.getDate() + i);
          return next;
        }
      }
    }

    return null;
  },

  /**
   * Calculate the next occurrence date for a recurring task
   * Returns null if not a recurring task
   */
  calculateNextOccurrence(task: Task, completedDate: Date = new Date()): Date | null {
    if (task.frequencyType === 'once') {
      return null;
    }

    const today = new Date(completedDate);
    today.setHours(0, 0, 0, 0);

    if (task.frequencyType === 'daily') {
      // Next day
      const next = new Date(today);
      next.setDate(next.getDate() + 1);
      return next;
    }

    if (task.frequencyType === 'weekly' && task.frequencyDays && task.frequencyDays.length > 0) {
      // Find next day that matches frequencyDays
      const sortedDays = [...task.frequencyDays].sort((a, b) => a - b);
      const currentDay = today.getDay();

      // Find the next occurrence day after today
      for (let i = 1; i <= 7; i++) {
        const checkDay = (currentDay + i) % 7;
        if (sortedDays.includes(checkDay)) {
          const next = new Date(today);
          next.setDate(next.getDate() + i);
          return next;
        }
      }
    }

    if (task.frequencyType === 'custom' && task.frequencyDays && task.frequencyDays.length > 0) {
      // Same as weekly with specific days
      const sortedDays = [...task.frequencyDays].sort((a, b) => a - b);
      const currentDay = today.getDay();

      for (let i = 1; i <= 7; i++) {
        const checkDay = (currentDay + i) % 7;
        if (sortedDays.includes(checkDay)) {
          const next = new Date(today);
          next.setDate(next.getDate() + i);
          return next;
        }
      }
    }

    return null;
  },

  /**
   * Complete a recurring task - updates to next occurrence instead of archiving
   * Returns the updated task, or null if task should be archived (non-recurring)
   */
  async completeRecurring(id: string): Promise<Task | null> {
    const task = await tasksRepo.getById(id);
    if (!task) return null;

    const nextDate = tasksRepo.calculateNextOccurrence(task);
    if (!nextDate) {
      // Not recurring, return null to indicate archiving should happen
      return null;
    }

    // Update the task with the next occurrence date
    const nextISO = nextDate.toISOString();
    await tasksRepo.update(id, {
      dueDate: nextISO,
      scheduledStart: task.scheduledStart ? nextISO : null,
      scheduledEnd: null, // Clear scheduled end
      status: 'todo',
    });

    return await tasksRepo.getById(id);
  },

  /**
   * Get recurring tasks that should appear on a specific date
   */
  async getRecurringTasksForDate(date: Date): Promise<Task[]> {
    const dayOfWeek = date.getDay();
    const dateStr = date.toISOString().split('T')[0];

    // Get all non-archived recurring tasks
    const rows = await db.query<TaskRow>(
      `SELECT * FROM tasks
       WHERE isArchived = 0
         AND status = 'todo'
         AND parentTaskId IS NULL
         AND frequencyType != 'once'
       ORDER BY priority DESC, createdAt DESC`
    );

    const tasks = rows.map(mapRow);

    // Filter tasks that should appear on this date
    return tasks.filter(task => {
      if (task.frequencyType === 'daily') {
        return true;
      }

      if ((task.frequencyType === 'weekly' || task.frequencyType === 'custom') && task.frequencyDays) {
        return task.frequencyDays.includes(dayOfWeek);
      }

      return false;
    });
  },

  /**
   * Apply scheduled times from optimizer to multiple tasks
   * Used after schedule optimization to update task scheduled times in batch
   */
  async applyScheduledTimes(scheduledItems: Array<{
    taskId: string;
    scheduledStart: string;
    scheduledEnd: string;
    locationId: string | null;
  }>): Promise<void> {
    const now = nowISO();

    // Update each task with its scheduled times
    for (const item of scheduledItems) {
      await db.execute(
        `UPDATE tasks
         SET scheduledStart = ?, scheduledEnd = ?, locationId = ?, updatedAt = ?
         WHERE id = ?`,
        [item.scheduledStart, item.scheduledEnd, item.locationId, now, item.taskId]
      );
    }
  },

  /**
   * Clear scheduled times for all tasks (optional, used when resetting schedule)
   */
  async clearAllScheduledTimes(): Promise<void> {
    const now = nowISO();
    await db.execute(
      `UPDATE tasks
       SET scheduledStart = NULL, scheduledEnd = NULL, updatedAt = ?
       WHERE isArchived = 0 AND status = 'todo'`,
      [now]
    );
  },
};
