/**
 * Workout Exercises repository
 * Manages exercise records within workout types (training activities)
 */
import { db, nowISO } from '../db';
import { generateUuid } from '@/utils/uuid';
import type { WorkoutExercise, NewWorkoutExercise } from '@/types/models';

interface WorkoutExerciseRow {
  id: string;
  activityId: string;
  name: string;
  sortIndex: number;
  sets: number | null;
  reps: number | null;
  weight: number | null;
  weightUnit: string | null;
  durationSeconds: number | null;
  restSeconds: number | null;
  intensity: number | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

function mapRow(row: WorkoutExerciseRow): WorkoutExercise {
  return {
    id: row.id,
    activityId: row.activityId,
    name: row.name,
    sortIndex: row.sortIndex,
    sets: row.sets,
    reps: row.reps,
    weight: row.weight,
    weightUnit: row.weightUnit as WorkoutExercise['weightUnit'],
    durationSeconds: row.durationSeconds,
    restSeconds: row.restSeconds,
    intensity: row.intensity,
    notes: row.notes,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export const workoutExercisesRepo = {
  /**
   * Get all exercises for a specific activity/workout type
   */
  async getByActivityId(activityId: string): Promise<WorkoutExercise[]> {
    const rows = await db.query<WorkoutExerciseRow>(
      'SELECT * FROM workout_exercises WHERE activityId = ? ORDER BY sortIndex ASC, createdAt ASC',
      [activityId]
    );
    return rows.map(mapRow);
  },

  /**
   * Get all exercises for a specific session type (new model)
   * Supports both old activityId field and new sessionTypeId field
   */
  async getBySessionTypeId(sessionTypeId: string): Promise<WorkoutExercise[]> {
    const rows = await db.query<WorkoutExerciseRow>(
      'SELECT * FROM workout_exercises WHERE activityId = ? OR sessionTypeId = ? ORDER BY sortIndex ASC, createdAt ASC',
      [sessionTypeId, sessionTypeId]
    );
    return rows.map(mapRow);
  },

  /**
   * Get a single exercise by ID
   */
  async getById(id: string): Promise<WorkoutExercise | null> {
    const row = await db.queryFirst<WorkoutExerciseRow>(
      'SELECT * FROM workout_exercises WHERE id = ?',
      [id]
    );
    return row ? mapRow(row) : null;
  },

  /**
   * Create a new exercise
   */
  async create(data: NewWorkoutExercise): Promise<WorkoutExercise> {
    const now = nowISO();
    const id = generateUuid();

    // Get max sortIndex for this activity
    const maxResult = await db.queryFirst<{ maxOrder: number | null }>(
      'SELECT MAX(sortIndex) as maxOrder FROM workout_exercises WHERE activityId = ?',
      [data.activityId]
    );
    const sortIndex = data.sortIndex ?? ((maxResult?.maxOrder ?? -1) + 1);

    await db.execute(
      `INSERT INTO workout_exercises (
        id, activityId, name, sortIndex, sets, reps, weight, weightUnit,
        durationSeconds, restSeconds, intensity, notes, createdAt, updatedAt
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        data.activityId,
        data.name,
        sortIndex,
        data.sets ?? null,
        data.reps ?? null,
        data.weight ?? null,
        data.weightUnit ?? null,
        data.durationSeconds ?? null,
        data.restSeconds ?? null,
        data.intensity ?? null,
        data.notes ?? null,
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

  /**
   * Update an exercise
   */
  async update(id: string, updates: Partial<NewWorkoutExercise>): Promise<void> {
    const fields: string[] = [];
    const values: any[] = [];

    if (updates.name !== undefined) {
      fields.push('name = ?');
      values.push(updates.name);
    }
    if (updates.sortIndex !== undefined) {
      fields.push('sortIndex = ?');
      values.push(updates.sortIndex);
    }
    if (updates.sets !== undefined) {
      fields.push('sets = ?');
      values.push(updates.sets);
    }
    if (updates.reps !== undefined) {
      fields.push('reps = ?');
      values.push(updates.reps);
    }
    if (updates.weight !== undefined) {
      fields.push('weight = ?');
      values.push(updates.weight);
    }
    if (updates.weightUnit !== undefined) {
      fields.push('weightUnit = ?');
      values.push(updates.weightUnit);
    }
    if (updates.durationSeconds !== undefined) {
      fields.push('durationSeconds = ?');
      values.push(updates.durationSeconds);
    }
    if (updates.restSeconds !== undefined) {
      fields.push('restSeconds = ?');
      values.push(updates.restSeconds);
    }
    if (updates.intensity !== undefined) {
      fields.push('intensity = ?');
      values.push(updates.intensity);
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
      `UPDATE workout_exercises SET ${fields.join(', ')} WHERE id = ?`,
      values
    );
  },

  /**
   * Delete an exercise
   */
  async delete(id: string): Promise<void> {
    await db.execute('DELETE FROM workout_exercises WHERE id = ?', [id]);
  },

  /**
   * Delete all exercises for an activity
   */
  async deleteByActivityId(activityId: string): Promise<void> {
    await db.execute('DELETE FROM workout_exercises WHERE activityId = ?', [activityId]);
  },

  /**
   * Reorder exercises within an activity
   */
  async reorder(activityId: string, orderedIds: string[]): Promise<void> {
    const now = nowISO();
    for (let i = 0; i < orderedIds.length; i++) {
      await db.execute(
        'UPDATE workout_exercises SET sortIndex = ?, updatedAt = ? WHERE id = ? AND activityId = ?',
        [i, now, orderedIds[i], activityId]
      );
    }
  },

  /**
   * Duplicate an exercise (useful for creating variations)
   */
  async duplicate(id: string): Promise<WorkoutExercise | null> {
    const original = await workoutExercisesRepo.getById(id);
    if (!original) return null;

    return workoutExercisesRepo.create({
      activityId: original.activityId,
      name: `${original.name} (copy)`,
      sortIndex: original.sortIndex + 1,
      sets: original.sets,
      reps: original.reps,
      weight: original.weight,
      weightUnit: original.weightUnit,
      durationSeconds: original.durationSeconds,
      restSeconds: original.restSeconds,
      intensity: original.intensity,
      notes: original.notes,
    });
  },

  /**
   * Get exercise count for an activity
   */
  async getCountByActivityId(activityId: string): Promise<number> {
    const result = await db.queryFirst<{ count: number }>(
      'SELECT COUNT(*) as count FROM workout_exercises WHERE activityId = ?',
      [activityId]
    );
    return result?.count ?? 0;
  },
};
