/**
 * Session Logs repository
 * Manages completed workout logs with detailed exercise results
 */
import { db, nowISO } from '../db';
import { generateUuid } from '@/utils/uuid';
import type { SessionLog, NewSessionLog, ExerciseResult } from '@/types/models';

interface SessionLogRow {
  id: string;
  sessionTypeId: string;
  taskId: string | null;
  completedAt: string;
  durationMinutes: number;
  perceivedEffort: number;
  notes: string | null;
  exerciseResults: string | null;
  weekNumber: number;
  yearNumber: number;
  createdAt: string;
  updatedAt: string;
}

function mapRow(row: SessionLogRow): SessionLog {
  return {
    id: row.id,
    sessionTypeId: row.sessionTypeId,
    taskId: row.taskId,
    completedAt: row.completedAt,
    durationMinutes: row.durationMinutes,
    perceivedEffort: row.perceivedEffort,
    notes: row.notes,
    exerciseResults: row.exerciseResults ? JSON.parse(row.exerciseResults) : null,
    weekNumber: row.weekNumber,
    yearNumber: row.yearNumber,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

// Extended log with session type and sport info
export interface SessionLogWithContext extends SessionLog {
  sessionTypeName: string;
  sportId: string;
  sportName: string;
  effectiveIcon: string | null;
  effectiveColor: string | null;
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

export const sessionLogsRepo = {
  async getAll(): Promise<SessionLog[]> {
    const rows = await db.query<SessionLogRow>(
      'SELECT * FROM session_logs ORDER BY completedAt DESC'
    );
    return rows.map(mapRow);
  },

  async getById(id: string): Promise<SessionLog | null> {
    const row = await db.queryFirst<SessionLogRow>(
      'SELECT * FROM session_logs WHERE id = ?',
      [id]
    );
    return row ? mapRow(row) : null;
  },

  async getBySessionTypeId(sessionTypeId: string, limit?: number): Promise<SessionLog[]> {
    const query = limit
      ? 'SELECT * FROM session_logs WHERE sessionTypeId = ? ORDER BY completedAt DESC LIMIT ?'
      : 'SELECT * FROM session_logs WHERE sessionTypeId = ? ORDER BY completedAt DESC';
    const params = limit ? [sessionTypeId, limit] : [sessionTypeId];

    const rows = await db.query<SessionLogRow>(query, params);
    return rows.map(mapRow);
  },

  async getByWeek(weekNumber: number, yearNumber: number): Promise<SessionLog[]> {
    const rows = await db.query<SessionLogRow>(
      'SELECT * FROM session_logs WHERE weekNumber = ? AND yearNumber = ? ORDER BY completedAt DESC',
      [weekNumber, yearNumber]
    );
    return rows.map(mapRow);
  },

  async getCurrentWeek(): Promise<SessionLog[]> {
    const now = new Date();
    const weekNumber = getISOWeek(now);
    const yearNumber = getISOWeekYear(now);
    return sessionLogsRepo.getByWeek(weekNumber, yearNumber);
  },

  async getCurrentWeekWithContext(): Promise<SessionLogWithContext[]> {
    const now = new Date();
    const weekNumber = getISOWeek(now);
    const yearNumber = getISOWeekYear(now);

    const rows = await db.query<SessionLogRow & {
      sessionTypeName: string;
      sportId: string;
      sportName: string;
      sessionTypeIcon: string | null;
      sessionTypeColor: string | null;
      sportIcon: string | null;
      sportColor: string | null;
    }>(
      `SELECT sl.*,
              st.name as sessionTypeName,
              st.icon as sessionTypeIcon,
              st.color as sessionTypeColor,
              s.id as sportId,
              s.name as sportName,
              s.icon as sportIcon,
              s.color as sportColor
       FROM session_logs sl
       JOIN session_types st ON sl.sessionTypeId = st.id
       JOIN sports s ON st.sportId = s.id
       WHERE sl.weekNumber = ? AND sl.yearNumber = ?
       ORDER BY sl.completedAt DESC`,
      [weekNumber, yearNumber]
    );

    return rows.map(row => {
      const log = mapRow(row);
      return {
        ...log,
        sessionTypeName: row.sessionTypeName,
        sportId: row.sportId,
        sportName: row.sportName,
        effectiveIcon: row.sessionTypeIcon ?? row.sportIcon,
        effectiveColor: row.sessionTypeColor ?? row.sportColor,
      };
    });
  },

  async create(data: NewSessionLog): Promise<SessionLog> {
    const now = nowISO();
    const id = generateUuid();

    await db.execute(
      `INSERT INTO session_logs (
        id, sessionTypeId, taskId, completedAt, durationMinutes, perceivedEffort,
        notes, exerciseResults, weekNumber, yearNumber, createdAt, updatedAt
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        data.sessionTypeId,
        data.taskId ?? null,
        data.completedAt,
        data.durationMinutes,
        data.perceivedEffort,
        data.notes ?? null,
        data.exerciseResults ? JSON.stringify(data.exerciseResults) : null,
        data.weekNumber,
        data.yearNumber,
        now,
        now,
      ]
    );

    return {
      id,
      sessionTypeId: data.sessionTypeId,
      taskId: data.taskId ?? null,
      completedAt: data.completedAt,
      durationMinutes: data.durationMinutes,
      perceivedEffort: data.perceivedEffort,
      notes: data.notes ?? null,
      exerciseResults: data.exerciseResults ?? null,
      weekNumber: data.weekNumber,
      yearNumber: data.yearNumber,
      createdAt: now,
      updatedAt: now,
    };
  },

  // Log a session now (convenience method)
  async logNow(
    sessionTypeId: string,
    durationMinutes: number,
    perceivedEffort: number,
    notes?: string,
    exerciseResults?: ExerciseResult[],
    taskId?: string
  ): Promise<SessionLog> {
    const now = new Date();
    return sessionLogsRepo.create({
      sessionTypeId,
      taskId: taskId ?? null,
      completedAt: now.toISOString(),
      durationMinutes,
      perceivedEffort,
      notes: notes ?? null,
      exerciseResults: exerciseResults ?? null,
      weekNumber: getISOWeek(now),
      yearNumber: getISOWeekYear(now),
    });
  },

  async update(id: string, updates: Partial<NewSessionLog>): Promise<void> {
    const fields: string[] = [];
    const values: any[] = [];

    if (updates.sessionTypeId !== undefined) {
      fields.push('sessionTypeId = ?');
      values.push(updates.sessionTypeId);
    }
    if (updates.taskId !== undefined) {
      fields.push('taskId = ?');
      values.push(updates.taskId);
    }
    if (updates.completedAt !== undefined) {
      fields.push('completedAt = ?');
      values.push(updates.completedAt);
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
    if (updates.exerciseResults !== undefined) {
      fields.push('exerciseResults = ?');
      values.push(updates.exerciseResults ? JSON.stringify(updates.exerciseResults) : null);
    }
    if (updates.weekNumber !== undefined) {
      fields.push('weekNumber = ?');
      values.push(updates.weekNumber);
    }
    if (updates.yearNumber !== undefined) {
      fields.push('yearNumber = ?');
      values.push(updates.yearNumber);
    }

    if (fields.length === 0) return;

    fields.push('updatedAt = ?');
    values.push(nowISO());
    values.push(id);

    await db.execute(
      `UPDATE session_logs SET ${fields.join(', ')} WHERE id = ?`,
      values
    );
  },

  async delete(id: string): Promise<void> {
    await db.execute('DELETE FROM session_logs WHERE id = ?', [id]);
  },

  // Get count of sessions per session type for a given week
  async getWeeklyCountsBySessionType(weekNumber: number, yearNumber: number): Promise<Record<string, number>> {
    const rows = await db.query<{ sessionTypeId: string; count: number }>(
      `SELECT sessionTypeId, COUNT(*) as count
       FROM session_logs
       WHERE weekNumber = ? AND yearNumber = ?
       GROUP BY sessionTypeId`,
      [weekNumber, yearNumber]
    );

    const counts: Record<string, number> = {};
    for (const row of rows) {
      counts[row.sessionTypeId] = row.count;
    }
    return counts;
  },

  // Get count of sessions per sport for a given week
  async getWeeklyCountsBySport(weekNumber: number, yearNumber: number): Promise<Record<string, number>> {
    const rows = await db.query<{ sportId: string; count: number }>(
      `SELECT st.sportId, COUNT(*) as count
       FROM session_logs sl
       JOIN session_types st ON sl.sessionTypeId = st.id
       WHERE sl.weekNumber = ? AND sl.yearNumber = ?
       GROUP BY st.sportId`,
      [weekNumber, yearNumber]
    );

    const counts: Record<string, number> = {};
    for (const row of rows) {
      counts[row.sportId] = row.count;
    }
    return counts;
  },

  // Calculate weekly load (sum of duration * perceived effort)
  async calculateWeeklyLoad(weekNumber: number, yearNumber: number): Promise<number> {
    const result = await db.queryFirst<{ load: number | null }>(
      `SELECT SUM(durationMinutes * perceivedEffort / 10.0) as load
       FROM session_logs
       WHERE weekNumber = ? AND yearNumber = ?`,
      [weekNumber, yearNumber]
    );
    return Math.round(result?.load ?? 0);
  },

  // Get recent logs (last N sessions)
  async getRecent(limit: number = 10): Promise<SessionLogWithContext[]> {
    const rows = await db.query<SessionLogRow & {
      sessionTypeName: string;
      sportId: string;
      sportName: string;
      sessionTypeIcon: string | null;
      sessionTypeColor: string | null;
      sportIcon: string | null;
      sportColor: string | null;
    }>(
      `SELECT sl.*,
              st.name as sessionTypeName,
              st.icon as sessionTypeIcon,
              st.color as sessionTypeColor,
              s.id as sportId,
              s.name as sportName,
              s.icon as sportIcon,
              s.color as sportColor
       FROM session_logs sl
       JOIN session_types st ON sl.sessionTypeId = st.id
       JOIN sports s ON st.sportId = s.id
       ORDER BY sl.completedAt DESC
       LIMIT ?`,
      [limit]
    );

    return rows.map(row => {
      const log = mapRow(row);
      return {
        ...log,
        sessionTypeName: row.sessionTypeName,
        sportId: row.sportId,
        sportName: row.sportName,
        effectiveIcon: row.sessionTypeIcon ?? row.sportIcon,
        effectiveColor: row.sessionTypeColor ?? row.sportColor,
      };
    });
  },

  // Get logs for a specific sport
  async getBySportId(sportId: string, limit?: number): Promise<SessionLog[]> {
    const query = limit
      ? `SELECT sl.* FROM session_logs sl
         JOIN session_types st ON sl.sessionTypeId = st.id
         WHERE st.sportId = ?
         ORDER BY sl.completedAt DESC
         LIMIT ?`
      : `SELECT sl.* FROM session_logs sl
         JOIN session_types st ON sl.sessionTypeId = st.id
         WHERE st.sportId = ?
         ORDER BY sl.completedAt DESC`;
    const params = limit ? [sportId, limit] : [sportId];

    const rows = await db.query<SessionLogRow>(query, params);
    return rows.map(mapRow);
  },
};
