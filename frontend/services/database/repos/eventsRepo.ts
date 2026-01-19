/**
 * Events repository
 */
import { db, nowISO } from '../db';
import { generateUuid } from '@/utils/uuid';
import type { Event, NewEvent } from '@/types/models';

interface EventRow {
  id: string;
  sectionId: string;
  title: string;
  startsAt: string;
  endsAt: string;
  location: string | null;
  createdAt: string;
  updatedAt: string;
}

function mapRow(row: EventRow): Event {
  return {
    id: row.id,
    sectionId: row.sectionId,
    title: row.title,
    startsAt: row.startsAt,
    endsAt: row.endsAt,
    location: row.location,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export const eventsRepo = {
  async getAll(): Promise<Event[]> {
    const rows = await db.query<EventRow>(
      'SELECT * FROM events ORDER BY startsAt ASC'
    );
    return rows.map(mapRow);
  },

  async getById(id: string): Promise<Event | null> {
    const row = await db.queryFirst<EventRow>(
      'SELECT * FROM events WHERE id = ?',
      [id]
    );
    return row ? mapRow(row) : null;
  },

  async getEventsForSection(sectionId: string): Promise<Event[]> {
    const rows = await db.query<EventRow>(
      'SELECT * FROM events WHERE sectionId = ? ORDER BY startsAt ASC',
      [sectionId]
    );
    return rows.map(mapRow);
  },

  async getEventsInRange(startISO: string, endISO: string): Promise<Event[]> {
    const rows = await db.query<EventRow>(
      `SELECT * FROM events
       WHERE startsAt < ? AND endsAt > ?
       ORDER BY startsAt ASC`,
      [endISO, startISO]
    );
    return rows.map(mapRow);
  },

  async getUpcomingEvents(limit: number = 10): Promise<Event[]> {
    const now = nowISO();
    const rows = await db.query<EventRow>(
      `SELECT * FROM events
       WHERE endsAt > ?
       ORDER BY startsAt ASC
       LIMIT ?`,
      [now, limit]
    );
    return rows.map(mapRow);
  },

  async create(data: NewEvent): Promise<Event> {
    const now = nowISO();
    const id = generateUuid();

    await db.execute(
      `INSERT INTO events (id, sectionId, title, startsAt, endsAt, location, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        data.sectionId,
        data.title,
        data.startsAt,
        data.endsAt,
        data.location ?? null,
        now,
        now,
      ]
    );

    return {
      id,
      sectionId: data.sectionId,
      title: data.title,
      startsAt: data.startsAt,
      endsAt: data.endsAt,
      location: data.location ?? null,
      createdAt: now,
      updatedAt: now,
    };
  },

  async update(id: string, updates: Partial<NewEvent>): Promise<void> {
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
    if (updates.startsAt !== undefined) {
      fields.push('startsAt = ?');
      values.push(updates.startsAt);
    }
    if (updates.endsAt !== undefined) {
      fields.push('endsAt = ?');
      values.push(updates.endsAt);
    }
    if (updates.location !== undefined) {
      fields.push('location = ?');
      values.push(updates.location);
    }

    if (fields.length === 0) return;

    fields.push('updatedAt = ?');
    values.push(nowISO());
    values.push(id);

    await db.execute(
      `UPDATE events SET ${fields.join(', ')} WHERE id = ?`,
      values
    );
  },

  async delete(id: string): Promise<void> {
    await db.execute('DELETE FROM events WHERE id = ?', [id]);
  },

  async moveToSection(eventId: string, sectionId: string): Promise<void> {
    await eventsRepo.update(eventId, { sectionId });
  },
};
