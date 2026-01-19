/**
 * Training Activities repository
 * Manages workout types (Boxing, Running, Gym, etc.)
 */
import { db, nowISO } from '../db';
import { generateUuid } from '@/utils/uuid';
import type { TrainingActivity, NewTrainingActivity, MuscleGroup } from '@/types/models';

interface TrainingActivityRow {
  id: string;
  parentActivityId: string | null;
  name: string;
  notes: string | null;
  icon: string | null;
  color: string | null;
  defaultDurationMinutes: number;
  defaultLocationId: string | null;
  requiresClass: number;
  intensityLevel: number;
  muscleGroups: string | null;
  isActive: number;
  sortIndex: number;
  createdAt: string;
  updatedAt: string;
}

function mapRow(row: TrainingActivityRow): TrainingActivity {
  return {
    id: row.id,
    parentActivityId: row.parentActivityId,
    name: row.name,
    notes: row.notes,
    icon: row.icon,
    color: row.color,
    defaultDurationMinutes: row.defaultDurationMinutes,
    defaultLocationId: row.defaultLocationId,
    requiresClass: row.requiresClass === 1,
    intensityLevel: row.intensityLevel as TrainingActivity['intensityLevel'],
    muscleGroups: row.muscleGroups ? JSON.parse(row.muscleGroups) : null,
    isActive: row.isActive === 1,
    sortIndex: row.sortIndex,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

// Activity with its children for hierarchical display
export interface ActivityWithChildren extends TrainingActivity {
  children: TrainingActivity[];
}

export const trainingActivitiesRepo = {
  async getAll(): Promise<TrainingActivity[]> {
    const rows = await db.query<TrainingActivityRow>(
      'SELECT * FROM training_activities ORDER BY sortIndex ASC, createdAt ASC'
    );
    return rows.map(mapRow);
  },

  async getActive(): Promise<TrainingActivity[]> {
    const rows = await db.query<TrainingActivityRow>(
      'SELECT * FROM training_activities WHERE isActive = 1 ORDER BY sortIndex ASC, createdAt ASC'
    );
    return rows.map(mapRow);
  },

  async getById(id: string): Promise<TrainingActivity | null> {
    const row = await db.queryFirst<TrainingActivityRow>(
      'SELECT * FROM training_activities WHERE id = ?',
      [id]
    );
    return row ? mapRow(row) : null;
  },

  async create(data: NewTrainingActivity): Promise<TrainingActivity> {
    const now = nowISO();
    const id = generateUuid();

    // Get max sortIndex for this level (siblings only)
    const parentCondition = data.parentActivityId
      ? 'parentActivityId = ?'
      : 'parentActivityId IS NULL';
    const parentParams = data.parentActivityId ? [data.parentActivityId] : [];

    const maxResult = await db.queryFirst<{ maxOrder: number | null }>(
      `SELECT MAX(sortIndex) as maxOrder FROM training_activities WHERE ${parentCondition}`,
      parentParams
    );
    const sortIndex = data.sortIndex ?? ((maxResult?.maxOrder ?? -1) + 1);

    await db.execute(
      `INSERT INTO training_activities (
        id, parentActivityId, name, notes, icon, color, defaultDurationMinutes, defaultLocationId,
        requiresClass, intensityLevel, muscleGroups, isActive, sortIndex,
        createdAt, updatedAt
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        data.parentActivityId ?? null,
        data.name,
        data.notes ?? null,
        data.icon ?? null,
        data.color ?? null,
        data.defaultDurationMinutes,
        data.defaultLocationId ?? null,
        data.requiresClass ? 1 : 0,
        data.intensityLevel,
        data.muscleGroups ? JSON.stringify(data.muscleGroups) : null,
        data.isActive ? 1 : 0,
        sortIndex,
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

  async update(id: string, updates: Partial<NewTrainingActivity>): Promise<void> {
    const fields: string[] = [];
    const values: any[] = [];

    if (updates.parentActivityId !== undefined) {
      fields.push('parentActivityId = ?');
      values.push(updates.parentActivityId);
    }
    if (updates.name !== undefined) {
      fields.push('name = ?');
      values.push(updates.name);
    }
    if (updates.notes !== undefined) {
      fields.push('notes = ?');
      values.push(updates.notes);
    }
    if (updates.icon !== undefined) {
      fields.push('icon = ?');
      values.push(updates.icon);
    }
    if (updates.color !== undefined) {
      fields.push('color = ?');
      values.push(updates.color);
    }
    if (updates.defaultDurationMinutes !== undefined) {
      fields.push('defaultDurationMinutes = ?');
      values.push(updates.defaultDurationMinutes);
    }
    if (updates.defaultLocationId !== undefined) {
      fields.push('defaultLocationId = ?');
      values.push(updates.defaultLocationId);
    }
    if (updates.requiresClass !== undefined) {
      fields.push('requiresClass = ?');
      values.push(updates.requiresClass ? 1 : 0);
    }
    if (updates.intensityLevel !== undefined) {
      fields.push('intensityLevel = ?');
      values.push(updates.intensityLevel);
    }
    if (updates.muscleGroups !== undefined) {
      fields.push('muscleGroups = ?');
      values.push(updates.muscleGroups ? JSON.stringify(updates.muscleGroups) : null);
    }
    if (updates.isActive !== undefined) {
      fields.push('isActive = ?');
      values.push(updates.isActive ? 1 : 0);
    }
    if (updates.sortIndex !== undefined) {
      fields.push('sortIndex = ?');
      values.push(updates.sortIndex);
    }

    if (fields.length === 0) return;

    fields.push('updatedAt = ?');
    values.push(nowISO());
    values.push(id);

    await db.execute(
      `UPDATE training_activities SET ${fields.join(', ')} WHERE id = ?`,
      values
    );
  },

  async delete(id: string): Promise<void> {
    await db.execute('DELETE FROM training_activities WHERE id = ?', [id]);
  },

  async reorder(orderedIds: string[]): Promise<void> {
    const now = nowISO();
    for (let i = 0; i < orderedIds.length; i++) {
      await db.execute(
        'UPDATE training_activities SET sortIndex = ?, updatedAt = ? WHERE id = ?',
        [i, now, orderedIds[i]]
      );
    }
  },

  async toggleActive(id: string): Promise<boolean> {
    const activity = await trainingActivitiesRepo.getById(id);
    if (!activity) return false;

    const newIsActive = !activity.isActive;
    await db.execute(
      'UPDATE training_activities SET isActive = ?, updatedAt = ? WHERE id = ?',
      [newIsActive ? 1 : 0, nowISO(), id]
    );

    return newIsActive;
  },

  // Get only parent activities (no parentActivityId)
  async getParentActivities(): Promise<TrainingActivity[]> {
    const rows = await db.query<TrainingActivityRow>(
      'SELECT * FROM training_activities WHERE parentActivityId IS NULL ORDER BY sortIndex ASC, createdAt ASC'
    );
    return rows.map(mapRow);
  },

  // Get only active parent activities
  async getActiveParents(): Promise<TrainingActivity[]> {
    const rows = await db.query<TrainingActivityRow>(
      'SELECT * FROM training_activities WHERE parentActivityId IS NULL AND isActive = 1 ORDER BY sortIndex ASC, createdAt ASC'
    );
    return rows.map(mapRow);
  },

  // Get children of a parent activity
  async getChildren(parentId: string): Promise<TrainingActivity[]> {
    const rows = await db.query<TrainingActivityRow>(
      'SELECT * FROM training_activities WHERE parentActivityId = ? ORDER BY sortIndex ASC, createdAt ASC',
      [parentId]
    );
    return rows.map(mapRow);
  },

  // Get active children of a parent activity
  async getActiveChildren(parentId: string): Promise<TrainingActivity[]> {
    const rows = await db.query<TrainingActivityRow>(
      'SELECT * FROM training_activities WHERE parentActivityId = ? AND isActive = 1 ORDER BY sortIndex ASC, createdAt ASC',
      [parentId]
    );
    return rows.map(mapRow);
  },

  // Get all activities with their children nested
  async getWithChildren(): Promise<ActivityWithChildren[]> {
    const allActivities = await trainingActivitiesRepo.getAll();

    // Filter to get only parents
    const parents = allActivities.filter(a => a.parentActivityId === null);

    // Build hierarchical structure
    return parents.map(parent => ({
      ...parent,
      children: allActivities.filter(a => a.parentActivityId === parent.id),
    }));
  },

  // Get active activities with their children nested
  async getActiveWithChildren(): Promise<ActivityWithChildren[]> {
    const allActivities = await trainingActivitiesRepo.getActive();

    // Filter to get only parents
    const parents = allActivities.filter(a => a.parentActivityId === null);

    // Build hierarchical structure
    return parents.map(parent => ({
      ...parent,
      children: allActivities.filter(a => a.parentActivityId === parent.id),
    }));
  },

  // Get activity with inherited properties from parent
  async getWithInheritedProps(id: string): Promise<TrainingActivity | null> {
    const activity = await trainingActivitiesRepo.getById(id);
    if (!activity) return null;

    // If it's a child activity, inherit missing properties from parent
    if (activity.parentActivityId) {
      const parent = await trainingActivitiesRepo.getById(activity.parentActivityId);
      if (parent) {
        return {
          ...activity,
          icon: activity.icon ?? parent.icon,
          color: activity.color ?? parent.color,
          defaultLocationId: activity.defaultLocationId ?? parent.defaultLocationId,
        };
      }
    }

    return activity;
  },
};
