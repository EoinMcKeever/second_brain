/**
 * Weekly Training Targets repository
 * Manages per-activity goals (e.g., 3x boxing per week)
 */
import { db, nowISO } from '../db';
import { generateUuid } from '@/utils/uuid';
import type { WeeklyTrainingTarget, NewWeeklyTrainingTarget, TimeOfDayPreference } from '@/types/models';

interface WeeklyTargetRow {
  id: string;
  activityId: string;
  targetCount: number;
  minDurationMinutes: number | null;
  preferredDays: string | null;
  preferredTimeOfDay: string;
  isActive: number;
  createdAt: string;
  updatedAt: string;
}

function mapRow(row: WeeklyTargetRow): WeeklyTrainingTarget {
  return {
    id: row.id,
    activityId: row.activityId,
    targetCount: row.targetCount,
    minDurationMinutes: row.minDurationMinutes,
    preferredDays: row.preferredDays ? JSON.parse(row.preferredDays) : null,
    preferredTimeOfDay: row.preferredTimeOfDay as TimeOfDayPreference,
    isActive: row.isActive === 1,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export const weeklyTargetsRepo = {
  async getAll(): Promise<WeeklyTrainingTarget[]> {
    const rows = await db.query<WeeklyTargetRow>(
      'SELECT * FROM weekly_training_targets ORDER BY createdAt ASC'
    );
    return rows.map(mapRow);
  },

  async getActive(): Promise<WeeklyTrainingTarget[]> {
    const rows = await db.query<WeeklyTargetRow>(
      'SELECT * FROM weekly_training_targets WHERE isActive = 1 ORDER BY createdAt ASC'
    );
    return rows.map(mapRow);
  },

  async getById(id: string): Promise<WeeklyTrainingTarget | null> {
    const row = await db.queryFirst<WeeklyTargetRow>(
      'SELECT * FROM weekly_training_targets WHERE id = ?',
      [id]
    );
    return row ? mapRow(row) : null;
  },

  async getByActivityId(activityId: string): Promise<WeeklyTrainingTarget | null> {
    const row = await db.queryFirst<WeeklyTargetRow>(
      'SELECT * FROM weekly_training_targets WHERE activityId = ?',
      [activityId]
    );
    return row ? mapRow(row) : null;
  },

  async create(data: NewWeeklyTrainingTarget): Promise<WeeklyTrainingTarget> {
    const now = nowISO();
    const id = generateUuid();

    await db.execute(
      `INSERT INTO weekly_training_targets (
        id, activityId, targetCount, minDurationMinutes, preferredDays,
        preferredTimeOfDay, isActive, createdAt, updatedAt
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        data.activityId,
        data.targetCount,
        data.minDurationMinutes ?? null,
        data.preferredDays ? JSON.stringify(data.preferredDays) : null,
        data.preferredTimeOfDay,
        data.isActive ? 1 : 0,
        now,
        now,
      ]
    );

    return {
      id,
      ...data,
      createdAt: now,
      updatedAt: now,
    };
  },

  async update(id: string, updates: Partial<NewWeeklyTrainingTarget>): Promise<void> {
    const fields: string[] = [];
    const values: any[] = [];

    if (updates.activityId !== undefined) {
      fields.push('activityId = ?');
      values.push(updates.activityId);
    }
    if (updates.targetCount !== undefined) {
      fields.push('targetCount = ?');
      values.push(updates.targetCount);
    }
    if (updates.minDurationMinutes !== undefined) {
      fields.push('minDurationMinutes = ?');
      values.push(updates.minDurationMinutes);
    }
    if (updates.preferredDays !== undefined) {
      fields.push('preferredDays = ?');
      values.push(updates.preferredDays ? JSON.stringify(updates.preferredDays) : null);
    }
    if (updates.preferredTimeOfDay !== undefined) {
      fields.push('preferredTimeOfDay = ?');
      values.push(updates.preferredTimeOfDay);
    }
    if (updates.isActive !== undefined) {
      fields.push('isActive = ?');
      values.push(updates.isActive ? 1 : 0);
    }

    if (fields.length === 0) return;

    fields.push('updatedAt = ?');
    values.push(nowISO());
    values.push(id);

    await db.execute(
      `UPDATE weekly_training_targets SET ${fields.join(', ')} WHERE id = ?`,
      values
    );
  },

  async delete(id: string): Promise<void> {
    await db.execute('DELETE FROM weekly_training_targets WHERE id = ?', [id]);
  },

  async deleteByActivityId(activityId: string): Promise<void> {
    await db.execute('DELETE FROM weekly_training_targets WHERE activityId = ?', [activityId]);
  },

  /**
   * Set or update the weekly target for an activity
   * Creates if doesn't exist, updates if exists
   */
  async setTarget(activityId: string, targetCount: number): Promise<WeeklyTrainingTarget> {
    const existing = await weeklyTargetsRepo.getByActivityId(activityId);

    if (existing) {
      await weeklyTargetsRepo.update(existing.id, { targetCount });
      return {
        ...existing,
        targetCount,
        updatedAt: nowISO(),
      };
    } else {
      return weeklyTargetsRepo.create({
        activityId,
        targetCount,
        minDurationMinutes: null,
        preferredDays: null,
        preferredTimeOfDay: 'any',
        isActive: true,
      });
    }
  },

  async toggleActive(id: string): Promise<boolean> {
    const target = await weeklyTargetsRepo.getById(id);
    if (!target) return false;

    const newIsActive = !target.isActive;
    await db.execute(
      'UPDATE weekly_training_targets SET isActive = ?, updatedAt = ? WHERE id = ?',
      [newIsActive ? 1 : 0, nowISO(), id]
    );

    return newIsActive;
  },
};
