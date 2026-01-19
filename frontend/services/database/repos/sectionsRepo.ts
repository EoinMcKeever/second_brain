/**
 * Sections repository
 */
import { db, nowISO } from '../db';
import { generateUuid } from '@/utils/uuid';
import type { Section, NewSection } from '@/types/models';

interface SectionRow {
  id: string;
  name: string;
  icon: string | null;
  color: string | null;
  orderIndex: number;
  isSystem: number;
  systemKey: string | null;
  createdAt: string;
  updatedAt: string;
}

function mapRow(row: SectionRow): Section {
  return {
    id: row.id,
    name: row.name,
    icon: row.icon,
    color: row.color,
    orderIndex: row.orderIndex,
    isSystem: row.isSystem === 1,
    systemKey: row.systemKey,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export const sectionsRepo = {
  async getAll(): Promise<Section[]> {
    const rows = await db.query<SectionRow>(
      'SELECT * FROM sections ORDER BY orderIndex ASC, createdAt ASC'
    );
    return rows.map(mapRow);
  },

  async getById(id: string): Promise<Section | null> {
    const row = await db.queryFirst<SectionRow>(
      'SELECT * FROM sections WHERE id = ?',
      [id]
    );
    return row ? mapRow(row) : null;
  },

  async getInboxSection(): Promise<Section | null> {
    const row = await db.queryFirst<SectionRow>(
      "SELECT * FROM sections WHERE systemKey = 'INBOX'"
    );
    return row ? mapRow(row) : null;
  },

  async create(data: NewSection): Promise<Section> {
    const now = nowISO();
    const id = generateUuid();

    // Get max orderIndex
    const maxResult = await db.queryFirst<{ maxOrder: number | null }>(
      'SELECT MAX(orderIndex) as maxOrder FROM sections'
    );
    const orderIndex = data.orderIndex ?? ((maxResult?.maxOrder ?? -1) + 1);

    await db.execute(
      `INSERT INTO sections (id, name, icon, color, orderIndex, isSystem, systemKey, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, ?, 0, NULL, ?, ?)`,
      [id, data.name, data.icon ?? null, data.color ?? null, orderIndex, now, now]
    );

    return {
      id,
      name: data.name,
      icon: data.icon ?? null,
      color: data.color ?? null,
      orderIndex,
      isSystem: false,
      systemKey: null,
      createdAt: now,
      updatedAt: now,
    };
  },

  async update(id: string, updates: Partial<NewSection>): Promise<void> {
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
    if (updates.orderIndex !== undefined) {
      fields.push('orderIndex = ?');
      values.push(updates.orderIndex);
    }

    if (fields.length === 0) return;

    fields.push('updatedAt = ?');
    values.push(nowISO());
    values.push(id);

    await db.execute(
      `UPDATE sections SET ${fields.join(', ')} WHERE id = ?`,
      values
    );
  },

  async delete(id: string): Promise<boolean> {
    // Check if it's a system section
    const section = await sectionsRepo.getById(id);
    if (!section) return false;
    if (section.isSystem) {
      console.warn('Cannot delete system section:', section.systemKey);
      return false;
    }

    await db.execute('DELETE FROM sections WHERE id = ?', [id]);
    return true;
  },

  async reorder(orderedIds: string[]): Promise<void> {
    const now = nowISO();
    for (let i = 0; i < orderedIds.length; i++) {
      await db.execute(
        'UPDATE sections SET orderIndex = ?, updatedAt = ? WHERE id = ?',
        [i, now, orderedIds[i]]
      );
    }
  },
};
