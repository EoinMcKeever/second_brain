/**
 * Notes repository
 */
import { db, nowISO } from '../db';
import { generateUuid } from '@/utils/uuid';
import type { Note, NewNote } from '@/types/models';

interface NoteRow {
  id: string;
  sectionId: string;
  taskId: string | null;
  title: string;
  content: string;
  isArchived: number;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

function mapRow(row: NoteRow): Note {
  return {
    id: row.id,
    sectionId: row.sectionId,
    taskId: row.taskId,
    title: row.title,
    content: row.content,
    isArchived: row.isArchived === 1,
    archivedAt: row.archivedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export const notesRepo = {
  async getAll(): Promise<Note[]> {
    const rows = await db.query<NoteRow>(
      'SELECT * FROM notes WHERE isArchived = 0 ORDER BY updatedAt DESC'
    );
    return rows.map(mapRow);
  },

  async getById(id: string): Promise<Note | null> {
    const row = await db.queryFirst<NoteRow>(
      'SELECT * FROM notes WHERE id = ?',
      [id]
    );
    return row ? mapRow(row) : null;
  },

  async getNotesForSection(sectionId: string): Promise<Note[]> {
    const rows = await db.query<NoteRow>(
      'SELECT * FROM notes WHERE sectionId = ? AND isArchived = 0 ORDER BY updatedAt DESC',
      [sectionId]
    );
    return rows.map(mapRow);
  },

  async create(data: NewNote): Promise<Note> {
    const now = nowISO();
    const id = generateUuid();

    await db.execute(
      `INSERT INTO notes (id, sectionId, taskId, title, content, isArchived, archivedAt, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, ?, 0, NULL, ?, ?)`,
      [id, data.sectionId, data.taskId, data.title, data.content, now, now]
    );

    return {
      id,
      sectionId: data.sectionId,
      taskId: data.taskId,
      title: data.title,
      content: data.content,
      isArchived: false,
      archivedAt: null,
      createdAt: now,
      updatedAt: now,
    };
  },

  async update(id: string, updates: Partial<NewNote>): Promise<void> {
    const fields: string[] = [];
    const values: any[] = [];

    if (updates.sectionId !== undefined) {
      fields.push('sectionId = ?');
      values.push(updates.sectionId);
    }
    if (updates.taskId !== undefined) {
      fields.push('taskId = ?');
      values.push(updates.taskId);
    }
    if (updates.title !== undefined) {
      fields.push('title = ?');
      values.push(updates.title);
    }
    if (updates.content !== undefined) {
      fields.push('content = ?');
      values.push(updates.content);
    }

    if (fields.length === 0) return;

    fields.push('updatedAt = ?');
    values.push(nowISO());
    values.push(id);

    await db.execute(
      `UPDATE notes SET ${fields.join(', ')} WHERE id = ?`,
      values
    );
  },

  async delete(id: string): Promise<void> {
    await db.execute('DELETE FROM notes WHERE id = ?', [id]);
  },

  async moveToSection(noteId: string, sectionId: string): Promise<void> {
    await notesRepo.update(noteId, { sectionId });
  },

  async getRecentNotes(limit: number = 10): Promise<Note[]> {
    const rows = await db.query<NoteRow>(
      'SELECT * FROM notes WHERE isArchived = 0 ORDER BY createdAt DESC LIMIT ?',
      [limit]
    );
    return rows.map(mapRow);
  },

  async getNotesForTask(taskId: string): Promise<Note[]> {
    const rows = await db.query<NoteRow>(
      'SELECT * FROM notes WHERE taskId = ? AND isArchived = 0 ORDER BY updatedAt DESC',
      [taskId]
    );
    return rows.map(mapRow);
  },

  async assignToTask(noteId: string, taskId: string | null): Promise<void> {
    await notesRepo.update(noteId, { taskId });
  },

  // Archive methods
  async archive(id: string): Promise<void> {
    const now = nowISO();
    await db.execute(
      'UPDATE notes SET isArchived = 1, archivedAt = ?, updatedAt = ? WHERE id = ?',
      [now, now, id]
    );
  },

  async unarchive(id: string): Promise<void> {
    const now = nowISO();
    await db.execute(
      'UPDATE notes SET isArchived = 0, archivedAt = NULL, updatedAt = ? WHERE id = ?',
      [now, id]
    );
  },

  async getArchived(): Promise<Note[]> {
    const rows = await db.query<NoteRow>(
      'SELECT * FROM notes WHERE isArchived = 1 ORDER BY archivedAt DESC'
    );
    return rows.map(mapRow);
  },

  async getArchivedForSection(sectionId: string): Promise<Note[]> {
    const rows = await db.query<NoteRow>(
      'SELECT * FROM notes WHERE sectionId = ? AND isArchived = 1 ORDER BY archivedAt DESC',
      [sectionId]
    );
    return rows.map(mapRow);
  },
};
