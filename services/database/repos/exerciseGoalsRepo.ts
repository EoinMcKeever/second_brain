/**
 * Exercise Goals repository
 * Manages session type MINIMUMS (optional minimum per week for each session type)
 * Minimums must add up to <= the sport's weeklyGoal
 */
import { db, nowISO } from '../db';
import { generateUuid } from '@/utils/uuid';
import type { ExerciseGoal, NewExerciseGoal, TimeOfDayPreference } from '@/types/models';

interface ExerciseGoalRow {
  id: string;
  sessionTypeId: string;
  weeklyFrequency: number; // DB column name (maps to minPerWeek in TypeScript)
  preferredDays: string | null;
  preferredTimeOfDay: string;
  minDurationMinutes: number | null;
  maxDurationMinutes: number | null;
  isActive: number;
  createdAt: string;
  updatedAt: string;
}

function mapRow(row: ExerciseGoalRow): ExerciseGoal {
  return {
    id: row.id,
    sessionTypeId: row.sessionTypeId,
    minPerWeek: row.weeklyFrequency, // Map DB column to TypeScript field
    preferredDays: row.preferredDays ? JSON.parse(row.preferredDays) : null,
    preferredTimeOfDay: row.preferredTimeOfDay as TimeOfDayPreference,
    minDurationMinutes: row.minDurationMinutes,
    maxDurationMinutes: row.maxDurationMinutes,
    isActive: row.isActive === 1,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

// Extended goal with session type and sport info
export interface ExerciseGoalWithContext extends ExerciseGoal {
  sessionTypeName: string;
  sportId: string;
  sportName: string;
  effectiveIcon: string | null;
  effectiveColor: string | null;
}

export const exerciseGoalsRepo = {
  async getAll(): Promise<ExerciseGoal[]> {
    const rows = await db.query<ExerciseGoalRow>(
      'SELECT * FROM exercise_goals ORDER BY createdAt ASC'
    );
    return rows.map(mapRow);
  },

  async getActive(): Promise<ExerciseGoal[]> {
    const rows = await db.query<ExerciseGoalRow>(
      'SELECT * FROM exercise_goals WHERE isActive = 1 ORDER BY createdAt ASC'
    );
    return rows.map(mapRow);
  },

  async getActiveWithContext(): Promise<ExerciseGoalWithContext[]> {
    const rows = await db.query<ExerciseGoalRow & {
      sessionTypeName: string;
      sportId: string;
      sportName: string;
      sessionTypeIcon: string | null;
      sessionTypeColor: string | null;
      sportIcon: string | null;
      sportColor: string | null;
    }>(
      `SELECT eg.*,
              st.name as sessionTypeName,
              st.icon as sessionTypeIcon,
              st.color as sessionTypeColor,
              s.id as sportId,
              s.name as sportName,
              s.icon as sportIcon,
              s.color as sportColor
       FROM exercise_goals eg
       JOIN session_types st ON eg.sessionTypeId = st.id
       JOIN sports s ON st.sportId = s.id
       WHERE eg.isActive = 1 AND st.isActive = 1 AND s.isActive = 1
       ORDER BY s.sortIndex, st.sortIndex`
    );

    return rows.map(row => {
      const goal = mapRow(row);
      return {
        ...goal,
        sessionTypeName: row.sessionTypeName,
        sportId: row.sportId,
        sportName: row.sportName,
        effectiveIcon: row.sessionTypeIcon ?? row.sportIcon,
        effectiveColor: row.sessionTypeColor ?? row.sportColor,
      };
    });
  },

  async getById(id: string): Promise<ExerciseGoal | null> {
    const row = await db.queryFirst<ExerciseGoalRow>(
      'SELECT * FROM exercise_goals WHERE id = ?',
      [id]
    );
    return row ? mapRow(row) : null;
  },

  async getBySessionTypeId(sessionTypeId: string): Promise<ExerciseGoal | null> {
    const row = await db.queryFirst<ExerciseGoalRow>(
      'SELECT * FROM exercise_goals WHERE sessionTypeId = ?',
      [sessionTypeId]
    );
    return row ? mapRow(row) : null;
  },

  async getBySportId(sportId: string): Promise<ExerciseGoal[]> {
    const rows = await db.query<ExerciseGoalRow>(
      `SELECT eg.* FROM exercise_goals eg
       JOIN session_types st ON eg.sessionTypeId = st.id
       WHERE st.sportId = ?
       ORDER BY st.sortIndex`,
      [sportId]
    );
    return rows.map(mapRow);
  },

  async create(data: NewExerciseGoal): Promise<ExerciseGoal> {
    const now = nowISO();
    const id = generateUuid();

    await db.execute(
      `INSERT INTO exercise_goals (
        id, sessionTypeId, weeklyFrequency, preferredDays, preferredTimeOfDay,
        minDurationMinutes, maxDurationMinutes, isActive, createdAt, updatedAt
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        data.sessionTypeId,
        data.minPerWeek, // minPerWeek maps to weeklyFrequency column
        data.preferredDays ? JSON.stringify(data.preferredDays) : null,
        data.preferredTimeOfDay,
        data.minDurationMinutes ?? null,
        data.maxDurationMinutes ?? null,
        data.isActive ? 1 : 0,
        now,
        now,
      ]
    );

    return {
      id,
      sessionTypeId: data.sessionTypeId,
      minPerWeek: data.minPerWeek,
      preferredDays: data.preferredDays ?? null,
      preferredTimeOfDay: data.preferredTimeOfDay,
      minDurationMinutes: data.minDurationMinutes ?? null,
      maxDurationMinutes: data.maxDurationMinutes ?? null,
      isActive: data.isActive,
      createdAt: now,
      updatedAt: now,
    };
  },

  async update(id: string, updates: Partial<NewExerciseGoal>): Promise<void> {
    const fields: string[] = [];
    const values: any[] = [];

    if (updates.sessionTypeId !== undefined) {
      fields.push('sessionTypeId = ?');
      values.push(updates.sessionTypeId);
    }
    if (updates.minPerWeek !== undefined) {
      fields.push('weeklyFrequency = ?'); // minPerWeek maps to weeklyFrequency column
      values.push(updates.minPerWeek);
    }
    if (updates.preferredDays !== undefined) {
      fields.push('preferredDays = ?');
      values.push(updates.preferredDays ? JSON.stringify(updates.preferredDays) : null);
    }
    if (updates.preferredTimeOfDay !== undefined) {
      fields.push('preferredTimeOfDay = ?');
      values.push(updates.preferredTimeOfDay);
    }
    if (updates.minDurationMinutes !== undefined) {
      fields.push('minDurationMinutes = ?');
      values.push(updates.minDurationMinutes);
    }
    if (updates.maxDurationMinutes !== undefined) {
      fields.push('maxDurationMinutes = ?');
      values.push(updates.maxDurationMinutes);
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
      `UPDATE exercise_goals SET ${fields.join(', ')} WHERE id = ?`,
      values
    );
  },

  async delete(id: string): Promise<void> {
    await db.execute('DELETE FROM exercise_goals WHERE id = ?', [id]);
  },

  // Upsert: Create or update a goal for a session type
  async setGoal(sessionTypeId: string, data: Partial<NewExerciseGoal>): Promise<ExerciseGoal> {
    const existing = await exerciseGoalsRepo.getBySessionTypeId(sessionTypeId);

    if (existing) {
      await exerciseGoalsRepo.update(existing.id, data);
      const updated = await exerciseGoalsRepo.getById(existing.id);
      return updated!;
    } else {
      return exerciseGoalsRepo.create({
        sessionTypeId,
        minPerWeek: data.minPerWeek ?? 1,
        preferredDays: data.preferredDays ?? null,
        preferredTimeOfDay: data.preferredTimeOfDay ?? 'any',
        minDurationMinutes: data.minDurationMinutes ?? null,
        maxDurationMinutes: data.maxDurationMinutes ?? null,
        isActive: data.isActive ?? true,
      });
    }
  },

  /**
   * Set a minimum requirement for a session type
   * Validates that total minimums don't exceed sport's weeklyGoal
   * @param sessionTypeId Session type to set minimum for
   * @param minPerWeek Minimum times per week (0 to remove minimum requirement)
   * @returns The created/updated goal, or throws if validation fails
   */
  async setMinimum(
    sessionTypeId: string,
    minPerWeek: number,
    options?: Partial<NewExerciseGoal>
  ): Promise<ExerciseGoal> {
    // Get session type to find the sport
    const sessionType = await db.queryFirst<{ sportId: string }>(
      'SELECT sportId FROM session_types WHERE id = ?',
      [sessionTypeId]
    );

    if (!sessionType) {
      throw new Error('Session type not found');
    }

    // Get sport's weekly goal
    const sport = await db.queryFirst<{ weeklyGoal: number | null }>(
      'SELECT weeklyGoal FROM sports WHERE id = ?',
      [sessionType.sportId]
    );

    if (sport?.weeklyGoal !== null && sport?.weeklyGoal !== undefined) {
      // Calculate current total minimums excluding this session type
      const currentTotal = await db.queryFirst<{ total: number | null }>(
        `SELECT SUM(eg.weeklyFrequency) as total
         FROM exercise_goals eg
         JOIN session_types st ON eg.sessionTypeId = st.id
         WHERE st.sportId = ? AND eg.isActive = 1 AND eg.sessionTypeId != ?`,
        [sessionType.sportId, sessionTypeId]
      );

      const otherMins = currentTotal?.total ?? 0;
      const newTotal = otherMins + minPerWeek;

      if (newTotal > sport.weeklyGoal) {
        throw new Error(
          `Total minimums (${newTotal}) would exceed sport goal (${sport.weeklyGoal}). ` +
          `Available: ${sport.weeklyGoal - otherMins}`
        );
      }
    }

    // If minPerWeek is 0 and there's an existing goal, delete it
    if (minPerWeek === 0) {
      const existing = await exerciseGoalsRepo.getBySessionTypeId(sessionTypeId);
      if (existing) {
        await exerciseGoalsRepo.delete(existing.id);
      }
      // Return a "null" goal object
      return {
        id: '',
        sessionTypeId,
        minPerWeek: 0,
        preferredDays: null,
        preferredTimeOfDay: 'any',
        minDurationMinutes: null,
        maxDurationMinutes: null,
        isActive: false,
        createdAt: '',
        updatedAt: '',
      };
    }

    // Set the goal
    return exerciseGoalsRepo.setGoal(sessionTypeId, {
      minPerWeek,
      ...options,
      isActive: true,
    });
  },

  /**
   * Remove the minimum requirement for a session type
   */
  async removeMinimum(sessionTypeId: string): Promise<void> {
    const existing = await exerciseGoalsRepo.getBySessionTypeId(sessionTypeId);
    if (existing) {
      await exerciseGoalsRepo.delete(existing.id);
    }
  },

  // Get sum of minimums for a sport (used for validation)
  async getSportMinimumsTotal(sportId: string): Promise<number> {
    const result = await db.queryFirst<{ total: number | null }>(
      `SELECT SUM(eg.weeklyFrequency) as total
       FROM exercise_goals eg
       JOIN session_types st ON eg.sessionTypeId = st.id
       WHERE st.sportId = ? AND eg.isActive = 1`,
      [sportId]
    );
    return result?.total ?? 0;
  },

  /**
   * Validate that a sport goal is high enough for current minimums
   */
  async validateSportGoal(sportId: string, proposedGoal: number): Promise<{
    isValid: boolean;
    currentMinimumsTotal: number;
    message?: string;
  }> {
    const currentMinimumsTotal = await exerciseGoalsRepo.getSportMinimumsTotal(sportId);

    if (proposedGoal < currentMinimumsTotal) {
      return {
        isValid: false,
        currentMinimumsTotal,
        message: `Sport goal (${proposedGoal}) cannot be less than sum of session type minimums (${currentMinimumsTotal})`,
      };
    }

    return { isValid: true, currentMinimumsTotal };
  },
};
