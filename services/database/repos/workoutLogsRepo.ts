/**
 * Workout Logs repository
 * Manages completed workout tracking for load/burnout prevention
 */
import { db, nowISO } from '../db';
import { generateUuid } from '@/utils/uuid';
import type { WorkoutLog, NewWorkoutLog } from '@/types/models';

interface WorkoutLogRow {
  id: string;
  activityId: string;
  completedAt: string;
  durationMinutes: number;
  perceivedEffort: number;
  notes: string | null;
  weekNumber: number;
  yearNumber: number;
  createdAt: string;
  updatedAt: string;
}

function mapRow(row: WorkoutLogRow): WorkoutLog {
  return {
    id: row.id,
    activityId: row.activityId,
    completedAt: row.completedAt,
    durationMinutes: row.durationMinutes,
    perceivedEffort: row.perceivedEffort,
    notes: row.notes,
    weekNumber: row.weekNumber,
    yearNumber: row.yearNumber,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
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

export const workoutLogsRepo = {
  async getAll(): Promise<WorkoutLog[]> {
    const rows = await db.query<WorkoutLogRow>(
      'SELECT * FROM workout_logs ORDER BY completedAt DESC'
    );
    return rows.map(mapRow);
  },

  async getById(id: string): Promise<WorkoutLog | null> {
    const row = await db.queryFirst<WorkoutLogRow>(
      'SELECT * FROM workout_logs WHERE id = ?',
      [id]
    );
    return row ? mapRow(row) : null;
  },

  async getByActivityId(activityId: string): Promise<WorkoutLog[]> {
    const rows = await db.query<WorkoutLogRow>(
      'SELECT * FROM workout_logs WHERE activityId = ? ORDER BY completedAt DESC',
      [activityId]
    );
    return rows.map(mapRow);
  },

  /**
   * Get workout logs for a specific week
   */
  async getByWeek(weekNumber: number, yearNumber: number): Promise<WorkoutLog[]> {
    const rows = await db.query<WorkoutLogRow>(
      'SELECT * FROM workout_logs WHERE weekNumber = ? AND yearNumber = ? ORDER BY completedAt DESC',
      [weekNumber, yearNumber]
    );
    return rows.map(mapRow);
  },

  /**
   * Get workout logs for current week
   */
  async getCurrentWeek(): Promise<WorkoutLog[]> {
    const now = new Date();
    const weekNumber = getISOWeek(now);
    const yearNumber = getISOWeekYear(now);
    return workoutLogsRepo.getByWeek(weekNumber, yearNumber);
  },

  /**
   * Get workout logs within a date range
   */
  async getInRange(startDate: string, endDate: string): Promise<WorkoutLog[]> {
    const rows = await db.query<WorkoutLogRow>(
      'SELECT * FROM workout_logs WHERE completedAt >= ? AND completedAt <= ? ORDER BY completedAt DESC',
      [startDate, endDate]
    );
    return rows.map(mapRow);
  },

  /**
   * Count workouts per activity for a week
   */
  async countByActivityForWeek(
    weekNumber: number,
    yearNumber: number
  ): Promise<Record<string, number>> {
    const rows = await db.query<{ activityId: string; count: number }>(
      `SELECT activityId, COUNT(*) as count
       FROM workout_logs
       WHERE weekNumber = ? AND yearNumber = ?
       GROUP BY activityId`,
      [weekNumber, yearNumber]
    );

    const counts: Record<string, number> = {};
    for (const row of rows) {
      counts[row.activityId] = row.count;
    }
    return counts;
  },

  /**
   * Count workouts per activity for current week
   */
  async countByActivityForCurrentWeek(): Promise<Record<string, number>> {
    const now = new Date();
    const weekNumber = getISOWeek(now);
    const yearNumber = getISOWeekYear(now);
    return workoutLogsRepo.countByActivityForWeek(weekNumber, yearNumber);
  },

  /**
   * Calculate weekly load based on completed workouts
   * Returns a score 0-100 based on intensity and duration
   */
  async calculateWeeklyLoad(weekNumber: number, yearNumber: number): Promise<number> {
    const logs = await workoutLogsRepo.getByWeek(weekNumber, yearNumber);

    if (logs.length === 0) return 0;

    // Calculate load: sum of (duration * effort / 10)
    // Normalized to 0-100 scale assuming max realistic load is ~10 hours at RPE 10
    const totalLoad = logs.reduce((sum, log) => {
      return sum + (log.durationMinutes * log.perceivedEffort / 10);
    }, 0);

    // Max expected weekly load: 600 minutes * 10 RPE / 10 = 600
    const maxExpectedLoad = 600;
    const percentage = Math.min(100, Math.round((totalLoad / maxExpectedLoad) * 100));

    return percentage;
  },

  async create(data: Omit<NewWorkoutLog, 'weekNumber' | 'yearNumber'>): Promise<WorkoutLog> {
    const now = nowISO();
    const id = generateUuid();
    const completedDate = new Date(data.completedAt);
    const weekNumber = getISOWeek(completedDate);
    const yearNumber = getISOWeekYear(completedDate);

    await db.execute(
      `INSERT INTO workout_logs (
        id, activityId, completedAt, durationMinutes, perceivedEffort,
        notes, weekNumber, yearNumber, createdAt, updatedAt
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        data.activityId,
        data.completedAt,
        data.durationMinutes,
        data.perceivedEffort,
        data.notes ?? null,
        weekNumber,
        yearNumber,
        now,
        now,
      ]
    );

    return {
      id,
      activityId: data.activityId,
      completedAt: data.completedAt,
      durationMinutes: data.durationMinutes,
      perceivedEffort: data.perceivedEffort,
      notes: data.notes ?? null,
      weekNumber,
      yearNumber,
      createdAt: now,
      updatedAt: now,
    };
  },

  /**
   * Quick log a workout for now
   */
  async logNow(
    activityId: string,
    durationMinutes: number,
    perceivedEffort: number,
    notes?: string
  ): Promise<WorkoutLog> {
    return workoutLogsRepo.create({
      activityId,
      completedAt: nowISO(),
      durationMinutes,
      perceivedEffort,
      notes: notes ?? null,
    });
  },

  async update(id: string, updates: Partial<NewWorkoutLog>): Promise<void> {
    const fields: string[] = [];
    const values: any[] = [];

    if (updates.activityId !== undefined) {
      fields.push('activityId = ?');
      values.push(updates.activityId);
    }
    if (updates.completedAt !== undefined) {
      fields.push('completedAt = ?');
      values.push(updates.completedAt);
      // Recalculate week/year
      const completedDate = new Date(updates.completedAt);
      fields.push('weekNumber = ?');
      values.push(getISOWeek(completedDate));
      fields.push('yearNumber = ?');
      values.push(getISOWeekYear(completedDate));
    }
    if (updates.durationMinutes !== undefined) {
      fields.push('durationMinutes = ?');
      values.push(updates.durationMinutes);
    }
    if (updates.perceivedEffort !== undefined) {
      fields.push('perceivedEffort = ?');
      values.push(updates.perceivedEffort);
    }
    if (updates.notes !== undefined) {
      fields.push('notes = ?');
      values.push(updates.notes);
    }

    if (fields.length === 0) return;

    fields.push('updatedAt = ?');
    values.push(nowISO());
    values.push(id);

    await db.execute(
      `UPDATE workout_logs SET ${fields.join(', ')} WHERE id = ?`,
      values
    );
  },

  async delete(id: string): Promise<void> {
    await db.execute('DELETE FROM workout_logs WHERE id = ?', [id]);
  },

  async deleteByActivityId(activityId: string): Promise<void> {
    await db.execute('DELETE FROM workout_logs WHERE activityId = ?', [activityId]);
  },
};
