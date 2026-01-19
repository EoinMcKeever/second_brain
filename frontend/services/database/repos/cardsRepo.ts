/**
 * Cards repository
 */
import { db, nowISO } from '../db';
import { generateUuid } from '@/utils/uuid';
import type { Card, NewCard, CardRating } from '@/types/models';

interface CardRow {
  id: string;
  deckId: string;
  front: string;
  back: string;
  dueAt: string;
  intervalDays: number;
  easeFactor: number;
  repetitions: number;
  lapses: number;
  lastReviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

function mapRow(row: CardRow): Card {
  return {
    id: row.id,
    deckId: row.deckId,
    front: row.front,
    back: row.back,
    dueAt: row.dueAt,
    intervalDays: row.intervalDays,
    easeFactor: row.easeFactor,
    repetitions: row.repetitions,
    lapses: row.lapses,
    lastReviewedAt: row.lastReviewedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

export const cardsRepo = {
  async getAll(): Promise<Card[]> {
    const rows = await db.query<CardRow>(
      'SELECT * FROM cards ORDER BY dueAt ASC'
    );
    return rows.map(mapRow);
  },

  async getById(id: string): Promise<Card | null> {
    const row = await db.queryFirst<CardRow>(
      'SELECT * FROM cards WHERE id = ?',
      [id]
    );
    return row ? mapRow(row) : null;
  },

  async getCardsForDeck(deckId: string): Promise<Card[]> {
    const rows = await db.query<CardRow>(
      'SELECT * FROM cards WHERE deckId = ? ORDER BY createdAt DESC',
      [deckId]
    );
    return rows.map(mapRow);
  },

  async getDueCards(deckId?: string): Promise<Card[]> {
    const now = nowISO();

    if (deckId) {
      const rows = await db.query<CardRow>(
        `SELECT * FROM cards
         WHERE deckId = ? AND dueAt <= ?
         ORDER BY dueAt ASC, createdAt ASC`,
        [deckId, now]
      );
      return rows.map(mapRow);
    }

    const rows = await db.query<CardRow>(
      `SELECT * FROM cards
       WHERE dueAt <= ?
       ORDER BY dueAt ASC, createdAt ASC`,
      [now]
    );
    return rows.map(mapRow);
  },

  async create(data: NewCard): Promise<Card> {
    const now = nowISO();
    const id = generateUuid();

    // Default spaced repetition values for new card
    const dueAt = now; // Due immediately
    const intervalDays = 1;
    const easeFactor = 2.5;
    const repetitions = 0;
    const lapses = 0;

    await db.execute(
      `INSERT INTO cards (
        id, deckId, front, back, dueAt, intervalDays, easeFactor,
        repetitions, lapses, lastReviewedAt, createdAt, updatedAt
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        data.deckId,
        data.front,
        data.back,
        dueAt,
        intervalDays,
        easeFactor,
        repetitions,
        lapses,
        null,
        now,
        now,
      ]
    );

    return {
      id,
      deckId: data.deckId,
      front: data.front,
      back: data.back,
      dueAt,
      intervalDays,
      easeFactor,
      repetitions,
      lapses,
      lastReviewedAt: null,
      createdAt: now,
      updatedAt: now,
    };
  },

  async update(id: string, updates: Partial<Card>): Promise<void> {
    const fields: string[] = [];
    const values: any[] = [];

    const fieldMap: Record<string, string> = {
      deckId: 'deckId',
      front: 'front',
      back: 'back',
      dueAt: 'dueAt',
      intervalDays: 'intervalDays',
      easeFactor: 'easeFactor',
      repetitions: 'repetitions',
      lapses: 'lapses',
      lastReviewedAt: 'lastReviewedAt',
    };

    for (const [key, col] of Object.entries(fieldMap)) {
      if ((updates as any)[key] !== undefined) {
        fields.push(`${col} = ?`);
        values.push((updates as any)[key]);
      }
    }

    if (fields.length === 0) return;

    fields.push('updatedAt = ?');
    values.push(nowISO());
    values.push(id);

    await db.execute(
      `UPDATE cards SET ${fields.join(', ')} WHERE id = ?`,
      values
    );
  },

  async delete(id: string): Promise<void> {
    await db.execute('DELETE FROM cards WHERE id = ?', [id]);
  },

  /**
   * Apply spaced repetition review rating
   * Simplified SM-2 algorithm
   */
  async applyReview(cardId: string, rating: CardRating): Promise<Card | null> {
    const card = await cardsRepo.getById(cardId);
    if (!card) return null;

    const now = new Date();
    const nowStr = now.toISOString();

    let { intervalDays, repetitions, lapses, easeFactor } = card;

    switch (rating) {
      case 'again':
        intervalDays = 1;
        repetitions = 0;
        lapses += 1;
        break;
      case 'hard':
        intervalDays = Math.max(1, Math.round(intervalDays * 1.2));
        repetitions += 1;
        break;
      case 'good':
        intervalDays = Math.max(1, Math.round(intervalDays * 2.0));
        repetitions += 1;
        break;
      case 'easy':
        intervalDays = Math.max(2, Math.round(intervalDays * 2.5));
        repetitions += 1;
        break;
    }

    const dueAt = addDays(now, intervalDays).toISOString();

    await cardsRepo.update(cardId, {
      intervalDays,
      repetitions,
      lapses,
      easeFactor,
      dueAt,
      lastReviewedAt: nowStr,
    });

    return {
      ...card,
      intervalDays,
      repetitions,
      lapses,
      dueAt,
      lastReviewedAt: nowStr,
      updatedAt: nowStr,
    };
  },

  async getCardCountsForDeck(deckId: string): Promise<{ total: number; due: number }> {
    const now = nowISO();
    const result = await db.queryFirst<{ total: number; due: number }>(
      `SELECT
        COUNT(*) as total,
        SUM(CASE WHEN dueAt <= ? THEN 1 ELSE 0 END) as due
       FROM cards WHERE deckId = ?`,
      [now, deckId]
    );
    return {
      total: result?.total ?? 0,
      due: result?.due ?? 0,
    };
  },
};
