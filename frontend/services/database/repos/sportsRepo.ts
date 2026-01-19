/**
 * Sports repository
 * Manages top-level sport categories (Gym, Running, Boxing, etc.)
 */
import { db, nowISO } from '../db';
import { generateUuid } from '@/utils/uuid';
import type { Sport, NewSport, TimeOfDayPreference } from '@/types/models';

interface SportRow {
  id: string;
  name: string;
  icon: string | null;
  color: string | null;
  sortIndex: number;
  isActive: number;
  weeklyGoal: number | null;
  preferredTimeOfDay: string;
  createdAt: string;
  updatedAt: string;
}

function mapRow(row: SportRow): Sport {
  return {
    id: row.id,
    name: row.name,
    icon: row.icon,
    color: row.color,
    sortIndex: row.sortIndex,
    isActive: row.isActive === 1,
    weeklyGoal: row.weeklyGoal,
    preferredTimeOfDay: (row.preferredTimeOfDay || 'any') as TimeOfDayPreference,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export const sportsRepo = {
  async getAll(): Promise<Sport[]> {
    const rows = await db.query<SportRow>(
      'SELECT * FROM sports ORDER BY sortIndex ASC, createdAt ASC'
    );
    return rows.map(mapRow);
  },

  async getActive(): Promise<Sport[]> {
    const rows = await db.query<SportRow>(
      'SELECT * FROM sports WHERE isActive = 1 ORDER BY sortIndex ASC, createdAt ASC'
    );
    return rows.map(mapRow);
  },

  async getById(id: string): Promise<Sport | null> {
    const row = await db.queryFirst<SportRow>(
      'SELECT * FROM sports WHERE id = ?',
      [id]
    );
    return row ? mapRow(row) : null;
  },

  async create(data: NewSport): Promise<Sport> {
    const now = nowISO();
    const id = generateUuid();

    // Get max sortIndex
    const maxResult = await db.queryFirst<{ maxOrder: number | null }>(
      'SELECT MAX(sortIndex) as maxOrder FROM sports'
    );
    const sortIndex = data.sortIndex ?? ((maxResult?.maxOrder ?? -1) + 1);

    await db.execute(
      `INSERT INTO sports (id, name, icon, color, sortIndex, isActive, weeklyGoal, preferredTimeOfDay, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        data.name,
        data.icon ?? null,
        data.color ?? null,
        sortIndex,
        data.isActive ? 1 : 0,
        data.weeklyGoal ?? null,
        data.preferredTimeOfDay ?? 'any',
        now,
        now,
      ]
    );

    return {
      id,
      name: data.name,
      icon: data.icon ?? null,
      color: data.color ?? null,
      sortIndex,
      isActive: data.isActive,
      weeklyGoal: data.weeklyGoal ?? null,
      preferredTimeOfDay: data.preferredTimeOfDay ?? 'any',
      createdAt: now,
      updatedAt: now,
    };
  },

  async update(id: string, updates: Partial<NewSport>): Promise<void> {
    const fields: string[] = [];
    const values: any[] = [];

    if (updates.name !== undefined) {
      fields.push('name = ?');
      values.push(updates.name);
    }
    if (updates.icon !== undefined) {
      fields.push('icon = ?');
      values.push(updates.icon);
    }
    if (updates.color !== undefined) {
      fields.push('color = ?');
      values.push(updates.color);
    }
    if (updates.sortIndex !== undefined) {
      fields.push('sortIndex = ?');
      values.push(updates.sortIndex);
    }
    if (updates.isActive !== undefined) {
      fields.push('isActive = ?');
      values.push(updates.isActive ? 1 : 0);
    }
    if (updates.weeklyGoal !== undefined) {
      fields.push('weeklyGoal = ?');
      values.push(updates.weeklyGoal);
    }
    if (updates.preferredTimeOfDay !== undefined) {
      fields.push('preferredTimeOfDay = ?');
      values.push(updates.preferredTimeOfDay);
    }

    if (fields.length === 0) return;

    fields.push('updatedAt = ?');
    values.push(nowISO());
    values.push(id);

    await db.execute(
      `UPDATE sports SET ${fields.join(', ')} WHERE id = ?`,
      values
    );
  },

  async delete(id: string): Promise<void> {
    await db.execute('DELETE FROM sports WHERE id = ?', [id]);
  },

  async reorder(orderedIds: string[]): Promise<void> {
    const now = nowISO();
    for (let i = 0; i < orderedIds.length; i++) {
      await db.execute(
        'UPDATE sports SET sortIndex = ?, updatedAt = ? WHERE id = ?',
        [i, now, orderedIds[i]]
      );
    }
  },

  async toggleActive(id: string): Promise<boolean> {
    const sport = await sportsRepo.getById(id);
    if (!sport) return false;

    const newIsActive = !sport.isActive;
    await db.execute(
      'UPDATE sports SET isActive = ?, updatedAt = ? WHERE id = ?',
      [newIsActive ? 1 : 0, nowISO(), id]
    );

    return newIsActive;
  },

  /**
   * Set the weekly goal for a sport
   * @param id Sport ID
   * @param weeklyGoal Number of sessions per week (or null to clear)
   * @param preferredTimeOfDay Optional time of day preference
   */
  async setSportGoal(
    id: string,
    weeklyGoal: number | null,
    preferredTimeOfDay?: TimeOfDayPreference
  ): Promise<Sport | null> {
    const sport = await sportsRepo.getById(id);
    if (!sport) return null;

    const updates: Partial<NewSport> = {
      weeklyGoal,
    };

    if (preferredTimeOfDay !== undefined) {
      updates.preferredTimeOfDay = preferredTimeOfDay;
    }

    await sportsRepo.update(id, updates);
    return sportsRepo.getById(id);
  },

  /**
   * Clear the weekly goal for a sport
   */
  async clearSportGoal(id: string): Promise<Sport | null> {
    return sportsRepo.setSportGoal(id, null);
  },

  /**
   * Get the sum of all session type minimums for a sport
   * Used to validate that minimums don't exceed sport goal
   */
  async getMinimumsTotalForSport(sportId: string): Promise<number> {
    const result = await db.queryFirst<{ total: number | null }>(
      `SELECT SUM(eg.weeklyFrequency) as total
       FROM exercise_goals eg
       JOIN session_types st ON eg.sessionTypeId = st.id
       WHERE st.sportId = ? AND eg.isActive = 1`,
      [sportId]
    );
    return result?.total ?? 0;
  },
};
