/**
 * Goals repository
 */
import { db, nowISO } from '../db';
import { generateUuid } from '@/utils/uuid';
import type { Goal, NewGoal, GoalStatus, TodoFilter } from '@/types/models';

interface GoalRow {
  id: string;
  sectionId: string;
  title: string;
  description: string | null;
  targetDate: string | null;
  status: string;
  isArchived: number;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

function mapRow(row: GoalRow): Goal {
  return {
    id: row.id,
    sectionId: row.sectionId,
    title: row.title,
    description: row.description,
    targetDate: row.targetDate,
    status: row.status as GoalStatus,
    isArchived: row.isArchived === 1,
    archivedAt: row.archivedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export const goalsRepo = {
  async getAll(): Promise<Goal[]> {
    const rows = await db.query<GoalRow>(
      'SELECT * FROM goals WHERE isArchived = 0 ORDER BY createdAt DESC'
    );
    return rows.map(mapRow);
  },

  async getById(id: string): Promise<Goal | null> {
    const row = await db.queryFirst<GoalRow>(
      'SELECT * FROM goals WHERE id = ?',
      [id]
    );
    return row ? mapRow(row) : null;
  },

  async getGoalsForSection(sectionId: string): Promise<Goal[]> {
    const rows = await db.query<GoalRow>(
      'SELECT * FROM goals WHERE sectionId = ? AND isArchived = 0 ORDER BY createdAt DESC',
      [sectionId]
    );
    return rows.map(mapRow);
  },

  async create(data: NewGoal): Promise<Goal> {
    const now = nowISO();
    const id = generateUuid();

    await db.execute(
      `INSERT INTO goals (id, sectionId, title, description, targetDate, status, isArchived, archivedAt, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        data.sectionId,
        data.title,
        data.description ?? null,
        data.targetDate ?? null,
        data.status,
        0, // isArchived
        null, // archivedAt
        now,
        now,
      ]
    );

    return {
      id,
      sectionId: data.sectionId,
      title: data.title,
      description: data.description ?? null,
      targetDate: data.targetDate ?? null,
      status: data.status,
      isArchived: false,
      archivedAt: null,
      createdAt: now,
      updatedAt: now,
    };
  },

  async update(id: string, updates: Partial<NewGoal>): Promise<void> {
    const fields: string[] = [];
    const values: any[] = [];

    if (updates.sectionId !== undefined) {
      fields.push('sectionId = ?');
      values.push(updates.sectionId);
    }
    if (updates.title !== undefined) {
      fields.push('title = ?');
      values.push(updates.title);
    }
    if (updates.description !== undefined) {
      fields.push('description = ?');
      values.push(updates.description);
    }
    if (updates.targetDate !== undefined) {
      fields.push('targetDate = ?');
      values.push(updates.targetDate);
    }
    if (updates.status !== undefined) {
      fields.push('status = ?');
      values.push(updates.status);
    }

    if (fields.length === 0) return;

    fields.push('updatedAt = ?');
    values.push(nowISO());
    values.push(id);

    await db.execute(
      `UPDATE goals SET ${fields.join(', ')} WHERE id = ?`,
      values
    );
  },

  async delete(id: string): Promise<void> {
    await db.execute('DELETE FROM goals WHERE id = ?', [id]);
  },

  async getGoalProgress(goalId: string): Promise<{ total: number; completed: number }> {
    const result = await db.queryFirst<{ total: number; completed: number }>(
      `SELECT
        COUNT(*) as total,
        SUM(CASE WHEN status = 'done' THEN 1 ELSE 0 END) as completed
       FROM tasks WHERE goalId = ? AND isArchived = 0`,
      [goalId]
    );
    return {
      total: result?.total ?? 0,
      completed: result?.completed ?? 0,
    };
  },

  async getGoalsFiltered(filter: TodoFilter): Promise<Goal[]> {
    const conditions: string[] = ["status = 'active'", 'isArchived = 0'];
    const params: any[] = [];

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayISO = today.toISOString();

    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowISO = tomorrow.toISOString();

    switch (filter) {
      case 'today':
        // Show goals with target date today or overdue, plus goals without target dates
        conditions.push(`(
          targetDate IS NULL OR targetDate < ?
        )`);
        params.push(tomorrowISO);
        break;
      case 'upcoming':
        // Show goals with target date in the future
        conditions.push('targetDate IS NOT NULL AND targetDate >= ?');
        params.push(tomorrowISO);
        break;
      case 'overdue':
        // Show goals past their target date
        conditions.push('targetDate IS NOT NULL AND targetDate < ?');
        params.push(todayISO);
        break;
      case 'all':
        // No additional date filter - show all active goals
        break;
    }

    // Sort: goals with dates first (by date ASC), then goals without dates
    const sql = `
      SELECT * FROM goals
      WHERE ${conditions.join(' AND ')}
      ORDER BY
        CASE WHEN targetDate IS NULL THEN 1 ELSE 0 END,
        targetDate ASC,
        createdAt DESC
    `;

    const rows = await db.query<GoalRow>(sql, params);
    return rows.map(mapRow);
  },

  // Archive methods
  async getArchivedGoals(): Promise<Goal[]> {
    const rows = await db.query<GoalRow>(
      'SELECT * FROM goals WHERE isArchived = 1 ORDER BY archivedAt DESC'
    );
    return rows.map(mapRow);
  },

  async getArchivedGoalsForSection(sectionId: string): Promise<Goal[]> {
    const rows = await db.query<GoalRow>(
      'SELECT * FROM goals WHERE sectionId = ? AND isArchived = 1 ORDER BY archivedAt DESC',
      [sectionId]
    );
    return rows.map(mapRow);
  },

  async archive(id: string): Promise<void> {
    const now = nowISO();
    await db.execute(
      'UPDATE goals SET isArchived = 1, archivedAt = ?, updatedAt = ? WHERE id = ?',
      [now, now, id]
    );
  },

  async unarchive(id: string): Promise<void> {
    const now = nowISO();
    await db.execute(
      'UPDATE goals SET isArchived = 0, archivedAt = NULL, updatedAt = ? WHERE id = ?',
      [now, id]
    );
  },
};
