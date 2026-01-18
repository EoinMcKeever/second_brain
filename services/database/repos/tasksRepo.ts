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
        data.dueDate ?? null,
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
      sortIndex,
      isArchived: false,
      archivedAt: null,
      createdAt: now,
      updatedAt: now,
    };
  },

  async update(id: string, updates: Partial<NewTask>): Promise<void> {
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
};
