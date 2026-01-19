/**
 * Class Schedules repository
 * Manages fixed class times at venues (e.g., Boxing at 6pm Monday)
 */
import { db, nowISO } from '../db';
import { generateUuid } from '@/utils/uuid';
import type { ClassSchedule, NewClassSchedule } from '@/types/models';

interface ClassScheduleRow {
  id: string;
  activityId: string;
  locationId: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  className: string | null;
  instructor: string | null;
  isActive: number;
  validFrom: string | null;
  validUntil: string | null;
  createdAt: string;
  updatedAt: string;
}

function mapRow(row: ClassScheduleRow): ClassSchedule {
  return {
    id: row.id,
    activityId: row.activityId,
    locationId: row.locationId,
    dayOfWeek: row.dayOfWeek,
    startTime: row.startTime,
    endTime: row.endTime,
    className: row.className,
    instructor: row.instructor,
    isActive: row.isActive === 1,
    validFrom: row.validFrom,
    validUntil: row.validUntil,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export const classSchedulesRepo = {
  async getAll(): Promise<ClassSchedule[]> {
    const rows = await db.query<ClassScheduleRow>(
      'SELECT * FROM class_schedules ORDER BY dayOfWeek ASC, startTime ASC'
    );
    return rows.map(mapRow);
  },

  async getActive(): Promise<ClassSchedule[]> {
    const now = nowISO().split('T')[0]; // Just the date part
    const rows = await db.query<ClassScheduleRow>(
      `SELECT * FROM class_schedules
       WHERE isActive = 1
       AND (validFrom IS NULL OR validFrom <= ?)
       AND (validUntil IS NULL OR validUntil >= ?)
       ORDER BY dayOfWeek ASC, startTime ASC`,
      [now, now]
    );
    return rows.map(mapRow);
  },

  async getById(id: string): Promise<ClassSchedule | null> {
    const row = await db.queryFirst<ClassScheduleRow>(
      'SELECT * FROM class_schedules WHERE id = ?',
      [id]
    );
    return row ? mapRow(row) : null;
  },

  async getByActivityId(activityId: string): Promise<ClassSchedule[]> {
    const rows = await db.query<ClassScheduleRow>(
      'SELECT * FROM class_schedules WHERE activityId = ? ORDER BY dayOfWeek ASC, startTime ASC',
      [activityId]
    );
    return rows.map(mapRow);
  },

  async getBySessionTypeId(sessionTypeId: string): Promise<ClassSchedule[]> {
    // Support both old activityId field and new sessionTypeId field
    const rows = await db.query<ClassScheduleRow>(
      'SELECT * FROM class_schedules WHERE activityId = ? OR sessionTypeId = ? ORDER BY dayOfWeek ASC, startTime ASC',
      [sessionTypeId, sessionTypeId]
    );
    return rows.map(mapRow);
  },

  async getByLocationId(locationId: string): Promise<ClassSchedule[]> {
    const rows = await db.query<ClassScheduleRow>(
      'SELECT * FROM class_schedules WHERE locationId = ? ORDER BY dayOfWeek ASC, startTime ASC',
      [locationId]
    );
    return rows.map(mapRow);
  },

  async getByDayOfWeek(dayOfWeek: number): Promise<ClassSchedule[]> {
    const rows = await db.query<ClassScheduleRow>(
      'SELECT * FROM class_schedules WHERE dayOfWeek = ? AND isActive = 1 ORDER BY startTime ASC',
      [dayOfWeek]
    );
    return rows.map(mapRow);
  },

  /**
   * Get upcoming classes for the next N days
   */
  async getUpcoming(days: number = 7): Promise<Array<ClassSchedule & { nextDate: Date }>> {
    const activeClasses = await classSchedulesRepo.getActive();
    const today = new Date();
    const todayDow = today.getDay();

    const result: Array<ClassSchedule & { nextDate: Date }> = [];

    for (let i = 0; i < days; i++) {
      const targetDate = new Date(today);
      targetDate.setDate(today.getDate() + i);
      const targetDow = targetDate.getDay();

      for (const cls of activeClasses) {
        if (cls.dayOfWeek === targetDow) {
          // Parse time and create full date
          const [hours, minutes] = cls.startTime.split(':').map(Number);
          const classDate = new Date(targetDate);
          classDate.setHours(hours, minutes, 0, 0);

          // Skip if the class is in the past today
          if (i === 0 && classDate < today) continue;

          result.push({
            ...cls,
            nextDate: classDate,
          });
        }
      }
    }

    // Sort by next occurrence date
    result.sort((a, b) => a.nextDate.getTime() - b.nextDate.getTime());

    return result;
  },

  async create(data: NewClassSchedule): Promise<ClassSchedule> {
    const now = nowISO();
    const id = generateUuid();

    await db.execute(
      `INSERT INTO class_schedules (
        id, activityId, locationId, dayOfWeek, startTime, endTime,
        className, instructor, isActive, validFrom, validUntil,
        createdAt, updatedAt
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        data.activityId,
        data.locationId,
        data.dayOfWeek,
        data.startTime,
        data.endTime,
        data.className ?? null,
        data.instructor ?? null,
        data.isActive ? 1 : 0,
        data.validFrom ?? null,
        data.validUntil ?? null,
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

  async update(id: string, updates: Partial<NewClassSchedule>): Promise<void> {
    const fields: string[] = [];
    const values: any[] = [];

    if (updates.activityId !== undefined) {
      fields.push('activityId = ?');
      values.push(updates.activityId);
    }
    if (updates.locationId !== undefined) {
      fields.push('locationId = ?');
      values.push(updates.locationId);
    }
    if (updates.dayOfWeek !== undefined) {
      fields.push('dayOfWeek = ?');
      values.push(updates.dayOfWeek);
    }
    if (updates.startTime !== undefined) {
      fields.push('startTime = ?');
      values.push(updates.startTime);
    }
    if (updates.endTime !== undefined) {
      fields.push('endTime = ?');
      values.push(updates.endTime);
    }
    if (updates.className !== undefined) {
      fields.push('className = ?');
      values.push(updates.className);
    }
    if (updates.instructor !== undefined) {
      fields.push('instructor = ?');
      values.push(updates.instructor);
    }
    if (updates.isActive !== undefined) {
      fields.push('isActive = ?');
      values.push(updates.isActive ? 1 : 0);
    }
    if (updates.validFrom !== undefined) {
      fields.push('validFrom = ?');
      values.push(updates.validFrom);
    }
    if (updates.validUntil !== undefined) {
      fields.push('validUntil = ?');
      values.push(updates.validUntil);
    }

    if (fields.length === 0) return;

    fields.push('updatedAt = ?');
    values.push(nowISO());
    values.push(id);

    await db.execute(
      `UPDATE class_schedules SET ${fields.join(', ')} WHERE id = ?`,
      values
    );
  },

  async delete(id: string): Promise<void> {
    await db.execute('DELETE FROM class_schedules WHERE id = ?', [id]);
  },

  async deleteByActivityId(activityId: string): Promise<void> {
    await db.execute('DELETE FROM class_schedules WHERE activityId = ?', [activityId]);
  },

  async toggleActive(id: string): Promise<boolean> {
    const schedule = await classSchedulesRepo.getById(id);
    if (!schedule) return false;

    const newIsActive = !schedule.isActive;
    await db.execute(
      'UPDATE class_schedules SET isActive = ?, updatedAt = ? WHERE id = ?',
      [newIsActive ? 1 : 0, nowISO(), id]
    );

    return newIsActive;
  },
};
