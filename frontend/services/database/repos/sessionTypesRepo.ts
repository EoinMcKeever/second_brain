/**
 * Session Types repository
 * Manages workout types within a sport (Upper Body, Easy Run, etc.)
 */
import { db, nowISO } from '../db';
import { generateUuid } from '@/utils/uuid';
import type { SessionType, NewSessionType, SchedulingMode, IntensityLevel, MuscleGroup, Sport } from '@/types/models';

interface SessionTypeRow {
  id: string;
  sportId: string;
  name: string;
  schedulingMode: string;
  defaultDurationMinutes: number;
  defaultLocationId: string | null;
  intensityLevel: number;
  muscleGroups: string | null;
  icon: string | null;
  color: string | null;
  sortIndex: number;
  isActive: number;
  createdAt: string;
  updatedAt: string;
}

function mapRow(row: SessionTypeRow): SessionType {
  return {
    id: row.id,
    sportId: row.sportId,
    name: row.name,
    schedulingMode: row.schedulingMode as SchedulingMode,
    defaultDurationMinutes: row.defaultDurationMinutes,
    defaultLocationId: row.defaultLocationId,
    intensityLevel: row.intensityLevel as IntensityLevel,
    muscleGroups: row.muscleGroups ? JSON.parse(row.muscleGroups) : null,
    icon: row.icon,
    color: row.color,
    sortIndex: row.sortIndex,
    isActive: row.isActive === 1,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

// SessionType with inherited properties from sport
export interface SessionTypeWithInherited extends SessionType {
  effectiveIcon: string | null;
  effectiveColor: string | null;
  sportName: string;
}

export const sessionTypesRepo = {
  async getAll(): Promise<SessionType[]> {
    const rows = await db.query<SessionTypeRow>(
      'SELECT * FROM session_types ORDER BY sportId, sortIndex ASC, createdAt ASC'
    );
    return rows.map(mapRow);
  },

  async getActive(): Promise<SessionType[]> {
    const rows = await db.query<SessionTypeRow>(
      'SELECT * FROM session_types WHERE isActive = 1 ORDER BY sportId, sortIndex ASC, createdAt ASC'
    );
    return rows.map(mapRow);
  },

  async getBySportId(sportId: string): Promise<SessionType[]> {
    const rows = await db.query<SessionTypeRow>(
      'SELECT * FROM session_types WHERE sportId = ? ORDER BY sortIndex ASC, createdAt ASC',
      [sportId]
    );
    return rows.map(mapRow);
  },

  async getActiveBySportId(sportId: string): Promise<SessionType[]> {
    const rows = await db.query<SessionTypeRow>(
      'SELECT * FROM session_types WHERE sportId = ? AND isActive = 1 ORDER BY sortIndex ASC, createdAt ASC',
      [sportId]
    );
    return rows.map(mapRow);
  },

  async getById(id: string): Promise<SessionType | null> {
    const row = await db.queryFirst<SessionTypeRow>(
      'SELECT * FROM session_types WHERE id = ?',
      [id]
    );
    return row ? mapRow(row) : null;
  },

  async getByIdWithInherited(id: string): Promise<SessionTypeWithInherited | null> {
    const row = await db.queryFirst<SessionTypeRow & { sportName: string; sportIcon: string | null; sportColor: string | null }>(
      `SELECT st.*, s.name as sportName, s.icon as sportIcon, s.color as sportColor
       FROM session_types st
       JOIN sports s ON st.sportId = s.id
       WHERE st.id = ?`,
      [id]
    );
    if (!row) return null;

    const sessionType = mapRow(row);
    return {
      ...sessionType,
      effectiveIcon: sessionType.icon ?? row.sportIcon,
      effectiveColor: sessionType.color ?? row.sportColor,
      sportName: row.sportName,
    };
  },

  async getAllWithInherited(): Promise<SessionTypeWithInherited[]> {
    const rows = await db.query<SessionTypeRow & { sportName: string; sportIcon: string | null; sportColor: string | null }>(
      `SELECT st.*, s.name as sportName, s.icon as sportIcon, s.color as sportColor
       FROM session_types st
       JOIN sports s ON st.sportId = s.id
       ORDER BY s.sortIndex, st.sortIndex ASC, st.createdAt ASC`
    );

    return rows.map(row => {
      const sessionType = mapRow(row);
      return {
        ...sessionType,
        effectiveIcon: sessionType.icon ?? row.sportIcon,
        effectiveColor: sessionType.color ?? row.sportColor,
        sportName: row.sportName,
      };
    });
  },

  async create(data: NewSessionType): Promise<SessionType> {
    const now = nowISO();
    const id = generateUuid();

    // Get max sortIndex for this sport
    const maxResult = await db.queryFirst<{ maxOrder: number | null }>(
      'SELECT MAX(sortIndex) as maxOrder FROM session_types WHERE sportId = ?',
      [data.sportId]
    );
    const sortIndex = data.sortIndex ?? ((maxResult?.maxOrder ?? -1) + 1);

    await db.execute(
      `INSERT INTO session_types (
        id, sportId, name, schedulingMode, defaultDurationMinutes, defaultLocationId,
        intensityLevel, muscleGroups, icon, color, sortIndex, isActive, createdAt, updatedAt
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        data.sportId,
        data.name,
        data.schedulingMode,
        data.defaultDurationMinutes,
        data.defaultLocationId ?? null,
        data.intensityLevel,
        data.muscleGroups ? JSON.stringify(data.muscleGroups) : null,
        data.icon ?? null,
        data.color ?? null,
        sortIndex,
        data.isActive ? 1 : 0,
        now,
        now,
      ]
    );

    return {
      id,
      sportId: data.sportId,
      name: data.name,
      schedulingMode: data.schedulingMode,
      defaultDurationMinutes: data.defaultDurationMinutes,
      defaultLocationId: data.defaultLocationId ?? null,
      intensityLevel: data.intensityLevel,
      muscleGroups: data.muscleGroups ?? null,
      icon: data.icon ?? null,
      color: data.color ?? null,
      sortIndex,
      isActive: data.isActive,
      createdAt: now,
      updatedAt: now,
    };
  },

  async update(id: string, updates: Partial<NewSessionType>): Promise<void> {
    const fields: string[] = [];
    const values: any[] = [];

    if (updates.sportId !== undefined) {
      fields.push('sportId = ?');
      values.push(updates.sportId);
    }
    if (updates.name !== undefined) {
      fields.push('name = ?');
      values.push(updates.name);
    }
    if (updates.schedulingMode !== undefined) {
      fields.push('schedulingMode = ?');
      values.push(updates.schedulingMode);
    }
    if (updates.defaultDurationMinutes !== undefined) {
      fields.push('defaultDurationMinutes = ?');
      values.push(updates.defaultDurationMinutes);
    }
    if (updates.defaultLocationId !== undefined) {
      fields.push('defaultLocationId = ?');
      values.push(updates.defaultLocationId);
    }
    if (updates.intensityLevel !== undefined) {
      fields.push('intensityLevel = ?');
      values.push(updates.intensityLevel);
    }
    if (updates.muscleGroups !== undefined) {
      fields.push('muscleGroups = ?');
      values.push(updates.muscleGroups ? JSON.stringify(updates.muscleGroups) : null);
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

    if (fields.length === 0) return;

    fields.push('updatedAt = ?');
    values.push(nowISO());
    values.push(id);

    await db.execute(
      `UPDATE session_types SET ${fields.join(', ')} WHERE id = ?`,
      values
    );
  },

  async delete(id: string): Promise<void> {
    await db.execute('DELETE FROM session_types WHERE id = ?', [id]);
  },

  async reorder(sportId: string, orderedIds: string[]): Promise<void> {
    const now = nowISO();
    for (let i = 0; i < orderedIds.length; i++) {
      await db.execute(
        'UPDATE session_types SET sortIndex = ?, updatedAt = ? WHERE id = ? AND sportId = ?',
        [i, now, orderedIds[i], sportId]
      );
    }
  },

  async toggleActive(id: string): Promise<boolean> {
    const sessionType = await sessionTypesRepo.getById(id);
    if (!sessionType) return false;

    const newIsActive = !sessionType.isActive;
    await db.execute(
      'UPDATE session_types SET isActive = ?, updatedAt = ? WHERE id = ?',
      [newIsActive ? 1 : 0, nowISO(), id]
    );

    return newIsActive;
  },

  // Get session types by scheduling mode
  async getBySchedulingMode(mode: SchedulingMode): Promise<SessionType[]> {
    const rows = await db.query<SessionTypeRow>(
      'SELECT * FROM session_types WHERE schedulingMode = ? AND isActive = 1 ORDER BY sportId, sortIndex ASC',
      [mode]
    );
    return rows.map(mapRow);
  },
};
