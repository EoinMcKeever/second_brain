/**
 * Decks repository
 */
import { db, nowISO } from '../db';
import { generateUuid } from '@/utils/uuid';
import type { Deck, NewDeck } from '@/types/models';

interface DeckRow {
  id: string;
  title: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
}

function mapRow(row: DeckRow): Deck {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export const decksRepo = {
  async getAll(): Promise<Deck[]> {
    const rows = await db.query<DeckRow>(
      'SELECT * FROM decks ORDER BY updatedAt DESC'
    );
    return rows.map(mapRow);
  },

  async getById(id: string): Promise<Deck | null> {
    const row = await db.queryFirst<DeckRow>(
      'SELECT * FROM decks WHERE id = ?',
      [id]
    );
    return row ? mapRow(row) : null;
  },

  async create(data: NewDeck): Promise<Deck> {
    const now = nowISO();
    const id = generateUuid();

    await db.execute(
      `INSERT INTO decks (id, title, description, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, ?)`,
      [id, data.title, data.description ?? null, now, now]
    );

    return {
      id,
      title: data.title,
      description: data.description ?? null,
      createdAt: now,
      updatedAt: now,
    };
  },

  async update(id: string, updates: Partial<NewDeck>): Promise<void> {
    const fields: string[] = [];
    const values: any[] = [];

    if (updates.title !== undefined) {
      fields.push('title = ?');
      values.push(updates.title);
    }
    if (updates.description !== undefined) {
      fields.push('description = ?');
      values.push(updates.description);
    }

    if (fields.length === 0) return;

    fields.push('updatedAt = ?');
    values.push(nowISO());
    values.push(id);

    await db.execute(
      `UPDATE decks SET ${fields.join(', ')} WHERE id = ?`,
      values
    );
  },

  async delete(id: string): Promise<void> {
    // Cards will cascade delete due to foreign key
    await db.execute('DELETE FROM decks WHERE id = ?', [id]);
  },

  async getDeckWithCardCounts(): Promise<Array<Deck & { totalCards: number; dueCards: number }>> {
    const now = nowISO();
    const rows = await db.query<DeckRow & { totalCards: number; dueCards: number }>(
      `SELECT
        d.*,
        COUNT(c.id) as totalCards,
        SUM(CASE WHEN c.dueAt <= ? THEN 1 ELSE 0 END) as dueCards
       FROM decks d
       LEFT JOIN cards c ON c.deckId = d.id
       GROUP BY d.id
       ORDER BY d.updatedAt DESC`,
      [now]
    );
    return rows.map(row => ({
      ...mapRow(row),
      totalCards: row.totalCards ?? 0,
      dueCards: row.dueCards ?? 0,
    }));
  },
};
