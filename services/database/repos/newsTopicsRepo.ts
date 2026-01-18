/**
 * News Topics repository
 */
import { db, nowISO } from '../db';
import { generateUuid } from '@/utils/uuid';
import type { NewsTopic, NewNewsTopic } from '@/types/models';

interface NewsTopicRow {
  id: string;
  topic: string;
  enabled: number;
}

function mapRow(row: NewsTopicRow): NewsTopic {
  return {
    id: row.id,
    topic: row.topic,
    enabled: row.enabled === 1,
  };
}

export const newsTopicsRepo = {
  async getAll(): Promise<NewsTopic[]> {
    const rows = await db.query<NewsTopicRow>(
      'SELECT * FROM news_topics ORDER BY topic ASC'
    );
    return rows.map(mapRow);
  },

  async getEnabled(): Promise<NewsTopic[]> {
    const rows = await db.query<NewsTopicRow>(
      'SELECT * FROM news_topics WHERE enabled = 1 ORDER BY topic ASC'
    );
    return rows.map(mapRow);
  },

  async getById(id: string): Promise<NewsTopic | null> {
    const row = await db.queryFirst<NewsTopicRow>(
      'SELECT * FROM news_topics WHERE id = ?',
      [id]
    );
    return row ? mapRow(row) : null;
  },

  async create(data: NewNewsTopic): Promise<NewsTopic> {
    const id = generateUuid();

    await db.execute(
      `INSERT INTO news_topics (id, topic, enabled) VALUES (?, ?, ?)`,
      [id, data.topic, data.enabled ? 1 : 0]
    );

    return {
      id,
      topic: data.topic,
      enabled: data.enabled,
    };
  },

  async update(id: string, updates: Partial<NewNewsTopic>): Promise<void> {
    const fields: string[] = [];
    const values: any[] = [];

    if (updates.topic !== undefined) {
      fields.push('topic = ?');
      values.push(updates.topic);
    }
    if (updates.enabled !== undefined) {
      fields.push('enabled = ?');
      values.push(updates.enabled ? 1 : 0);
    }

    if (fields.length === 0) return;

    values.push(id);

    await db.execute(
      `UPDATE news_topics SET ${fields.join(', ')} WHERE id = ?`,
      values
    );
  },

  async toggleEnabled(id: string): Promise<NewsTopic | null> {
    const topic = await newsTopicsRepo.getById(id);
    if (!topic) return null;

    const newEnabled = !topic.enabled;
    await newsTopicsRepo.update(id, { enabled: newEnabled });

    return { ...topic, enabled: newEnabled };
  },

  async delete(id: string): Promise<void> {
    await db.execute('DELETE FROM news_topics WHERE id = ?', [id]);
  },

  async seedDefaultTopics(): Promise<void> {
    const existing = await newsTopicsRepo.getAll();
    if (existing.length > 0) return;

    const defaultTopics = [
      'Technology',
      'Science',
      'Business',
      'Health',
      'Sports',
      'Entertainment',
    ];

    for (const topic of defaultTopics) {
      await newsTopicsRepo.create({ topic, enabled: true });
    }
  },
};
