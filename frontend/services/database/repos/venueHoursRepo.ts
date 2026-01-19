/**
 * Venue Hours repository
 * Manages gym/venue operating hours
 */
import { db, nowISO } from '../db';
import { generateUuid } from '@/utils/uuid';
import type { VenueHours, NewVenueHours } from '@/types/models';

interface VenueHoursRow {
  id: string;
  locationId: string;
  dayOfWeek: number;
  openTime: string | null;
  closeTime: string | null;
  isOpen: number;
  createdAt: string;
  updatedAt: string;
}

function mapRow(row: VenueHoursRow): VenueHours {
  return {
    id: row.id,
    locationId: row.locationId,
    dayOfWeek: row.dayOfWeek,
    openTime: row.openTime,
    closeTime: row.closeTime,
    isOpen: row.isOpen === 1,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const venueHoursRepo = {
  async getAll(): Promise<VenueHours[]> {
    const rows = await db.query<VenueHoursRow>(
      'SELECT * FROM venue_hours ORDER BY locationId, dayOfWeek ASC'
    );
    return rows.map(mapRow);
  },

  async getById(id: string): Promise<VenueHours | null> {
    const row = await db.queryFirst<VenueHoursRow>(
      'SELECT * FROM venue_hours WHERE id = ?',
      [id]
    );
    return row ? mapRow(row) : null;
  },

  async getByLocationId(locationId: string): Promise<VenueHours[]> {
    const rows = await db.query<VenueHoursRow>(
      'SELECT * FROM venue_hours WHERE locationId = ? ORDER BY dayOfWeek ASC',
      [locationId]
    );
    return rows.map(mapRow);
  },

  async getByLocationAndDay(locationId: string, dayOfWeek: number): Promise<VenueHours | null> {
    const row = await db.queryFirst<VenueHoursRow>(
      'SELECT * FROM venue_hours WHERE locationId = ? AND dayOfWeek = ?',
      [locationId, dayOfWeek]
    );
    return row ? mapRow(row) : null;
  },

  /**
   * Check if a venue is open at a specific time on a specific day
   */
  async isOpenAt(locationId: string, dayOfWeek: number, time: string): Promise<boolean> {
    const hours = await venueHoursRepo.getByLocationAndDay(locationId, dayOfWeek);

    if (!hours) return true; // No hours set = assume always open
    if (!hours.isOpen) return false;
    if (!hours.openTime || !hours.closeTime) return hours.isOpen;

    // Compare times (HH:MM format)
    return time >= hours.openTime && time <= hours.closeTime;
  },

  /**
   * Get open hours for today for a location
   */
  async getTodayHours(locationId: string): Promise<VenueHours | null> {
    const today = new Date().getDay();
    return venueHoursRepo.getByLocationAndDay(locationId, today);
  },

  /**
   * Get formatted hours string for display
   */
  async getFormattedHours(locationId: string): Promise<string[]> {
    const hours = await venueHoursRepo.getByLocationId(locationId);
    const result: string[] = [];

    for (let day = 0; day < 7; day++) {
      const dayHours = hours.find(h => h.dayOfWeek === day);
      if (!dayHours || !dayHours.isOpen) {
        result.push(`${DAY_NAMES[day]}: Closed`);
      } else if (dayHours.openTime && dayHours.closeTime) {
        result.push(`${DAY_NAMES[day]}: ${dayHours.openTime} - ${dayHours.closeTime}`);
      } else {
        result.push(`${DAY_NAMES[day]}: Open`);
      }
    }

    return result;
  },

  async create(data: NewVenueHours): Promise<VenueHours> {
    const now = nowISO();
    const id = generateUuid();

    await db.execute(
      `INSERT INTO venue_hours (
        id, locationId, dayOfWeek, openTime, closeTime, isOpen,
        createdAt, updatedAt
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        data.locationId,
        data.dayOfWeek,
        data.openTime ?? null,
        data.closeTime ?? null,
        data.isOpen ? 1 : 0,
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

  async update(id: string, updates: Partial<NewVenueHours>): Promise<void> {
    const fields: string[] = [];
    const values: any[] = [];

    if (updates.locationId !== undefined) {
      fields.push('locationId = ?');
      values.push(updates.locationId);
    }
    if (updates.dayOfWeek !== undefined) {
      fields.push('dayOfWeek = ?');
      values.push(updates.dayOfWeek);
    }
    if (updates.openTime !== undefined) {
      fields.push('openTime = ?');
      values.push(updates.openTime);
    }
    if (updates.closeTime !== undefined) {
      fields.push('closeTime = ?');
      values.push(updates.closeTime);
    }
    if (updates.isOpen !== undefined) {
      fields.push('isOpen = ?');
      values.push(updates.isOpen ? 1 : 0);
    }

    if (fields.length === 0) return;

    fields.push('updatedAt = ?');
    values.push(nowISO());
    values.push(id);

    await db.execute(
      `UPDATE venue_hours SET ${fields.join(', ')} WHERE id = ?`,
      values
    );
  },

  async delete(id: string): Promise<void> {
    await db.execute('DELETE FROM venue_hours WHERE id = ?', [id]);
  },

  async deleteByLocationId(locationId: string): Promise<void> {
    await db.execute('DELETE FROM venue_hours WHERE locationId = ?', [locationId]);
  },

  /**
   * Set or update hours for a specific location and day
   * Creates if doesn't exist, updates if exists
   */
  async setHours(
    locationId: string,
    dayOfWeek: number,
    openTime: string | null,
    closeTime: string | null,
    isOpen: boolean = true
  ): Promise<VenueHours> {
    const existing = await venueHoursRepo.getByLocationAndDay(locationId, dayOfWeek);

    if (existing) {
      await venueHoursRepo.update(existing.id, { openTime, closeTime, isOpen });
      return {
        ...existing,
        openTime,
        closeTime,
        isOpen,
        updatedAt: nowISO(),
      };
    } else {
      return venueHoursRepo.create({
        locationId,
        dayOfWeek,
        openTime,
        closeTime,
        isOpen,
      });
    }
  },

  /**
   * Set a location as always open (24/7)
   */
  async setAlwaysOpen(locationId: string): Promise<void> {
    // Delete existing hours and set all days as open
    await venueHoursRepo.deleteByLocationId(locationId);

    for (let day = 0; day < 7; day++) {
      await venueHoursRepo.create({
        locationId,
        dayOfWeek: day,
        openTime: '00:00',
        closeTime: '23:59',
        isOpen: true,
      });
    }
  },

  /**
   * Bulk set hours for a location (all 7 days)
   */
  async setWeeklyHours(
    locationId: string,
    hours: Array<{
      dayOfWeek: number;
      openTime: string | null;
      closeTime: string | null;
      isOpen: boolean;
    }>
  ): Promise<void> {
    for (const h of hours) {
      await venueHoursRepo.setHours(locationId, h.dayOfWeek, h.openTime, h.closeTime, h.isOpen);
    }
  },
};
