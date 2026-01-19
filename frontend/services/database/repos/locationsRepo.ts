/**
 * Locations repository
 * Manages physical locations and travel times for scheduling optimization
 */
import { db, nowISO } from '../db';
import { generateUuid } from '@/utils/uuid';
import type { Location, NewLocation, LocationTravelTime, NewLocationTravelTime } from '@/types/models';

interface LocationRow {
  id: string;
  name: string;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  icon: string | null;
  color: string | null;
  isDefault: number;
  sortIndex: number;
  venueType: string | null;
  alwaysAvailable: number;
  createdAt: string;
  updatedAt: string;
}

interface TravelTimeRow {
  id: string;
  fromLocationId: string;
  toLocationId: string;
  travelMinutes: number;
  travelMode: string;
  createdAt: string;
  updatedAt: string;
}

function mapLocationRow(row: LocationRow): Location {
  return {
    id: row.id,
    name: row.name,
    address: row.address,
    latitude: row.latitude,
    longitude: row.longitude,
    icon: row.icon,
    color: row.color,
    isDefault: row.isDefault === 1,
    sortIndex: row.sortIndex,
    venueType: row.venueType as Location['venueType'],
    alwaysAvailable: row.alwaysAvailable === 1,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function mapTravelTimeRow(row: TravelTimeRow): LocationTravelTime {
  return {
    id: row.id,
    fromLocationId: row.fromLocationId,
    toLocationId: row.toLocationId,
    travelMinutes: row.travelMinutes,
    travelMode: row.travelMode as LocationTravelTime['travelMode'],
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export const locationsRepo = {
  // ==================== LOCATIONS ====================

  async getAll(): Promise<Location[]> {
    const rows = await db.query<LocationRow>(
      'SELECT * FROM locations ORDER BY isDefault DESC, sortIndex ASC, createdAt ASC'
    );
    return rows.map(mapLocationRow);
  },

  async getById(id: string): Promise<Location | null> {
    const row = await db.queryFirst<LocationRow>(
      'SELECT * FROM locations WHERE id = ?',
      [id]
    );
    return row ? mapLocationRow(row) : null;
  },

  async getDefault(): Promise<Location | null> {
    const row = await db.queryFirst<LocationRow>(
      'SELECT * FROM locations WHERE isDefault = 1 LIMIT 1'
    );
    return row ? mapLocationRow(row) : null;
  },

  async create(data: NewLocation): Promise<Location> {
    const now = nowISO();
    const id = generateUuid();

    // Get max sortIndex
    const maxResult = await db.queryFirst<{ maxOrder: number | null }>(
      'SELECT MAX(sortIndex) as maxOrder FROM locations'
    );
    const sortIndex = data.sortIndex ?? ((maxResult?.maxOrder ?? -1) + 1);

    // If this is being set as default, unset other defaults
    if (data.isDefault) {
      await db.execute('UPDATE locations SET isDefault = 0, updatedAt = ?', [now]);
    }

    await db.execute(
      `INSERT INTO locations (id, name, address, latitude, longitude, icon, color, isDefault, sortIndex, venueType, alwaysAvailable, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        data.name,
        data.address ?? null,
        data.latitude ?? null,
        data.longitude ?? null,
        data.icon ?? null,
        data.color ?? null,
        data.isDefault ? 1 : 0,
        sortIndex,
        data.venueType ?? null,
        data.alwaysAvailable ? 1 : 0,
        now,
        now,
      ]
    );

    return {
      id,
      ...data,
      sortIndex,
      createdAt: now,
      updatedAt: now,
    };
  },

  async update(id: string, updates: Partial<NewLocation>): Promise<void> {
    const fields: string[] = [];
    const values: any[] = [];

    if (updates.name !== undefined) {
      fields.push('name = ?');
      values.push(updates.name);
    }
    if (updates.address !== undefined) {
      fields.push('address = ?');
      values.push(updates.address);
    }
    if (updates.latitude !== undefined) {
      fields.push('latitude = ?');
      values.push(updates.latitude);
    }
    if (updates.longitude !== undefined) {
      fields.push('longitude = ?');
      values.push(updates.longitude);
    }
    if (updates.icon !== undefined) {
      fields.push('icon = ?');
      values.push(updates.icon);
    }
    if (updates.color !== undefined) {
      fields.push('color = ?');
      values.push(updates.color);
    }
    if (updates.isDefault !== undefined) {
      // If setting as default, unset other defaults first
      if (updates.isDefault) {
        await db.execute('UPDATE locations SET isDefault = 0, updatedAt = ?', [nowISO()]);
      }
      fields.push('isDefault = ?');
      values.push(updates.isDefault ? 1 : 0);
    }
    if (updates.sortIndex !== undefined) {
      fields.push('sortIndex = ?');
      values.push(updates.sortIndex);
    }
    if (updates.venueType !== undefined) {
      fields.push('venueType = ?');
      values.push(updates.venueType);
    }
    if (updates.alwaysAvailable !== undefined) {
      fields.push('alwaysAvailable = ?');
      values.push(updates.alwaysAvailable ? 1 : 0);
    }

    if (fields.length === 0) return;

    fields.push('updatedAt = ?');
    values.push(nowISO());
    values.push(id);

    await db.execute(
      `UPDATE locations SET ${fields.join(', ')} WHERE id = ?`,
      values
    );
  },

  async delete(id: string): Promise<boolean> {
    // Check if it's the default location
    const location = await locationsRepo.getById(id);
    if (!location) return false;

    // Prevent deleting the only location
    const count = await db.queryFirst<{ count: number }>(
      'SELECT COUNT(*) as count FROM locations'
    );
    if (count?.count === 1) {
      console.warn('Cannot delete the only location');
      return false;
    }

    await db.execute('DELETE FROM locations WHERE id = ?', [id]);

    // If we deleted the default, make the first remaining location default
    if (location.isDefault) {
      const first = await db.queryFirst<LocationRow>(
        'SELECT * FROM locations ORDER BY sortIndex ASC LIMIT 1'
      );
      if (first) {
        await db.execute('UPDATE locations SET isDefault = 1, updatedAt = ? WHERE id = ?', [
          nowISO(),
          first.id,
        ]);
      }
    }

    return true;
  },

  async reorder(orderedIds: string[]): Promise<void> {
    const now = nowISO();
    for (let i = 0; i < orderedIds.length; i++) {
      await db.execute(
        'UPDATE locations SET sortIndex = ?, updatedAt = ? WHERE id = ?',
        [i, now, orderedIds[i]]
      );
    }
  },

  // ==================== TRAVEL TIMES ====================

  async getAllTravelTimes(): Promise<LocationTravelTime[]> {
    const rows = await db.query<TravelTimeRow>(
      'SELECT * FROM location_travel_times ORDER BY createdAt ASC'
    );
    return rows.map(mapTravelTimeRow);
  },

  async getTravelTime(
    fromId: string,
    toId: string,
    mode: LocationTravelTime['travelMode'] = 'driving'
  ): Promise<LocationTravelTime | null> {
    const row = await db.queryFirst<TravelTimeRow>(
      'SELECT * FROM location_travel_times WHERE fromLocationId = ? AND toLocationId = ? AND travelMode = ?',
      [fromId, toId, mode]
    );
    return row ? mapTravelTimeRow(row) : null;
  },

  async getTravelTimesFrom(fromId: string): Promise<LocationTravelTime[]> {
    const rows = await db.query<TravelTimeRow>(
      'SELECT * FROM location_travel_times WHERE fromLocationId = ?',
      [fromId]
    );
    return rows.map(mapTravelTimeRow);
  },

  async getTravelTimesTo(toId: string): Promise<LocationTravelTime[]> {
    const rows = await db.query<TravelTimeRow>(
      'SELECT * FROM location_travel_times WHERE toLocationId = ?',
      [toId]
    );
    return rows.map(mapTravelTimeRow);
  },

  async setTravelTime(data: NewLocationTravelTime): Promise<LocationTravelTime> {
    const now = nowISO();

    // Check if exists
    const existing = await locationsRepo.getTravelTime(
      data.fromLocationId,
      data.toLocationId,
      data.travelMode
    );

    if (existing) {
      // Update existing
      await db.execute(
        `UPDATE location_travel_times
         SET travelMinutes = ?, updatedAt = ?
         WHERE id = ?`,
        [data.travelMinutes, now, existing.id]
      );
      return {
        ...existing,
        travelMinutes: data.travelMinutes,
        updatedAt: now,
      };
    } else {
      // Create new
      const id = generateUuid();
      await db.execute(
        `INSERT INTO location_travel_times (id, fromLocationId, toLocationId, travelMinutes, travelMode, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [id, data.fromLocationId, data.toLocationId, data.travelMinutes, data.travelMode, now, now]
      );
      return {
        id,
        ...data,
        createdAt: now,
        updatedAt: now,
      };
    }
  },

  async deleteTravelTime(id: string): Promise<void> {
    await db.execute('DELETE FROM location_travel_times WHERE id = ?', [id]);
  },

  // Get travel time matrix for optimizer
  async getTravelTimeMatrix(
    mode: LocationTravelTime['travelMode'] = 'driving'
  ): Promise<Map<string, Map<string, number>>> {
    const times = await db.query<TravelTimeRow>(
      'SELECT * FROM location_travel_times WHERE travelMode = ?',
      [mode]
    );

    const matrix = new Map<string, Map<string, number>>();
    for (const row of times) {
      if (!matrix.has(row.fromLocationId)) {
        matrix.set(row.fromLocationId, new Map());
      }
      matrix.get(row.fromLocationId)!.set(row.toLocationId, row.travelMinutes);
    }

    return matrix;
  },
};
