/**
 * Scheduling Rules repository
 * Manages user-defined scheduling constraints for calendar optimization
 */
import { db, nowISO } from '../db';
import { generateUuid } from '@/utils/uuid';
import type {
  SchedulingRule,
  NewSchedulingRule,
  SchedulingRuleConfig,
  SchedulingRuleType,
  TaskSequence,
  NewTaskSequence,
  CustomTaskType,
  NewCustomTaskType,
} from '@/types/models';

interface RuleRow {
  id: string;
  name: string;
  description: string | null;
  ruleType: string;
  isActive: number;
  priority: number;
  config: string;
  sortIndex: number;
  createdAt: string;
  updatedAt: string;
}

interface SequenceRow {
  id: string;
  predecessorTaskId: string;
  successorTaskId: string;
  gapMinutes: number | null;
  mustBeConsecutive: number;
  createdAt: string;
}

interface CustomTypeRow {
  id: string;
  name: string;
  icon: string | null;
  color: string | null;
  defaultDurationMinutes: number;
  defaultEnergyLevel: string | null;
  defaultTimeOfDay: string;
  createdAt: string;
  updatedAt: string;
}

function mapRuleRow(row: RuleRow): SchedulingRule {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    ruleType: row.ruleType as SchedulingRuleType,
    isActive: row.isActive === 1,
    priority: row.priority,
    config: JSON.parse(row.config) as SchedulingRuleConfig,
    sortIndex: row.sortIndex,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function mapSequenceRow(row: SequenceRow): TaskSequence {
  return {
    id: row.id,
    predecessorTaskId: row.predecessorTaskId,
    successorTaskId: row.successorTaskId,
    gapMinutes: row.gapMinutes,
    mustBeConsecutive: row.mustBeConsecutive === 1,
    createdAt: row.createdAt,
  };
}

function mapCustomTypeRow(row: CustomTypeRow): CustomTaskType {
  return {
    id: row.id,
    name: row.name,
    icon: row.icon,
    color: row.color,
    defaultDurationMinutes: row.defaultDurationMinutes,
    defaultEnergyLevel: row.defaultEnergyLevel as CustomTaskType['defaultEnergyLevel'],
    defaultTimeOfDay: row.defaultTimeOfDay as CustomTaskType['defaultTimeOfDay'],
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export const schedulingRulesRepo = {
  // ==================== SCHEDULING RULES ====================

  async getAllRules(): Promise<SchedulingRule[]> {
    const rows = await db.query<RuleRow>(
      'SELECT * FROM scheduling_rules ORDER BY priority DESC, sortIndex ASC'
    );
    return rows.map(mapRuleRow);
  },

  async getActiveRules(): Promise<SchedulingRule[]> {
    const rows = await db.query<RuleRow>(
      'SELECT * FROM scheduling_rules WHERE isActive = 1 ORDER BY priority DESC, sortIndex ASC'
    );
    return rows.map(mapRuleRow);
  },

  async getRulesByType(ruleType: SchedulingRuleType): Promise<SchedulingRule[]> {
    const rows = await db.query<RuleRow>(
      'SELECT * FROM scheduling_rules WHERE ruleType = ? ORDER BY priority DESC, sortIndex ASC',
      [ruleType]
    );
    return rows.map(mapRuleRow);
  },

  async getRuleById(id: string): Promise<SchedulingRule | null> {
    const row = await db.queryFirst<RuleRow>(
      'SELECT * FROM scheduling_rules WHERE id = ?',
      [id]
    );
    return row ? mapRuleRow(row) : null;
  },

  async createRule(data: NewSchedulingRule): Promise<SchedulingRule> {
    const now = nowISO();
    const id = generateUuid();

    // Get max sortIndex
    const maxResult = await db.queryFirst<{ maxOrder: number | null }>(
      'SELECT MAX(sortIndex) as maxOrder FROM scheduling_rules'
    );
    const sortIndex = data.sortIndex ?? ((maxResult?.maxOrder ?? -1) + 1);

    await db.execute(
      `INSERT INTO scheduling_rules (id, name, description, ruleType, isActive, priority, config, sortIndex, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        data.name,
        data.description ?? null,
        data.ruleType,
        data.isActive ? 1 : 0,
        data.priority,
        JSON.stringify(data.config),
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

  async updateRule(id: string, updates: Partial<NewSchedulingRule>): Promise<void> {
    const fields: string[] = [];
    const values: any[] = [];

    if (updates.name !== undefined) {
      fields.push('name = ?');
      values.push(updates.name);
    }
    if (updates.description !== undefined) {
      fields.push('description = ?');
      values.push(updates.description);
    }
    if (updates.ruleType !== undefined) {
      fields.push('ruleType = ?');
      values.push(updates.ruleType);
    }
    if (updates.isActive !== undefined) {
      fields.push('isActive = ?');
      values.push(updates.isActive ? 1 : 0);
    }
    if (updates.priority !== undefined) {
      fields.push('priority = ?');
      values.push(updates.priority);
    }
    if (updates.config !== undefined) {
      fields.push('config = ?');
      values.push(JSON.stringify(updates.config));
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
      `UPDATE scheduling_rules SET ${fields.join(', ')} WHERE id = ?`,
      values
    );
  },

  async deleteRule(id: string): Promise<void> {
    await db.execute('DELETE FROM scheduling_rules WHERE id = ?', [id]);
  },

  async toggleRuleActive(id: string): Promise<boolean> {
    const rule = await schedulingRulesRepo.getRuleById(id);
    if (!rule) return false;

    const newState = !rule.isActive;
    await db.execute(
      'UPDATE scheduling_rules SET isActive = ?, updatedAt = ? WHERE id = ?',
      [newState ? 1 : 0, nowISO(), id]
    );
    return newState;
  },

  async reorderRules(orderedIds: string[]): Promise<void> {
    const now = nowISO();
    for (let i = 0; i < orderedIds.length; i++) {
      await db.execute(
        'UPDATE scheduling_rules SET sortIndex = ?, updatedAt = ? WHERE id = ?',
        [i, now, orderedIds[i]]
      );
    }
  },

  // ==================== TASK SEQUENCES ====================

  async getAllSequences(): Promise<TaskSequence[]> {
    const rows = await db.query<SequenceRow>(
      'SELECT * FROM task_sequences ORDER BY createdAt ASC'
    );
    return rows.map(mapSequenceRow);
  },

  async getSequencesForTask(taskId: string): Promise<{
    predecessors: TaskSequence[];
    successors: TaskSequence[];
  }> {
    const predecessors = await db.query<SequenceRow>(
      'SELECT * FROM task_sequences WHERE successorTaskId = ?',
      [taskId]
    );
    const successors = await db.query<SequenceRow>(
      'SELECT * FROM task_sequences WHERE predecessorTaskId = ?',
      [taskId]
    );

    return {
      predecessors: predecessors.map(mapSequenceRow),
      successors: successors.map(mapSequenceRow),
    };
  },

  async createSequence(data: NewTaskSequence): Promise<TaskSequence> {
    const now = nowISO();
    const id = generateUuid();

    // Check for cycles (A->B->A would be invalid)
    const wouldCycle = await schedulingRulesRepo.wouldCreateCycle(
      data.predecessorTaskId,
      data.successorTaskId
    );
    if (wouldCycle) {
      throw new Error('Cannot create sequence: would create a cycle');
    }

    await db.execute(
      `INSERT INTO task_sequences (id, predecessorTaskId, successorTaskId, gapMinutes, mustBeConsecutive, createdAt)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        id,
        data.predecessorTaskId,
        data.successorTaskId,
        data.gapMinutes ?? null,
        data.mustBeConsecutive ? 1 : 0,
        now,
      ]
    );

    return {
      id,
      ...data,
      createdAt: now,
    };
  },

  async deleteSequence(id: string): Promise<void> {
    await db.execute('DELETE FROM task_sequences WHERE id = ?', [id]);
  },

  async deleteSequenceByTasks(predecessorId: string, successorId: string): Promise<void> {
    await db.execute(
      'DELETE FROM task_sequences WHERE predecessorTaskId = ? AND successorTaskId = ?',
      [predecessorId, successorId]
    );
  },

  async wouldCreateCycle(predecessorId: string, successorId: string): Promise<boolean> {
    // Check if successorId is already a predecessor of predecessorId (directly or transitively)
    const visited = new Set<string>();
    const queue = [predecessorId];

    while (queue.length > 0) {
      const current = queue.shift()!;
      if (current === successorId) {
        return true; // Would create cycle
      }
      if (visited.has(current)) continue;
      visited.add(current);

      const predecessors = await db.query<{ predecessorTaskId: string }>(
        'SELECT predecessorTaskId FROM task_sequences WHERE successorTaskId = ?',
        [current]
      );
      for (const row of predecessors) {
        queue.push(row.predecessorTaskId);
      }
    }

    return false;
  },

  // ==================== CUSTOM TASK TYPES ====================

  async getAllCustomTypes(): Promise<CustomTaskType[]> {
    const rows = await db.query<CustomTypeRow>(
      'SELECT * FROM custom_task_types ORDER BY name ASC'
    );
    return rows.map(mapCustomTypeRow);
  },

  async getCustomTypeById(id: string): Promise<CustomTaskType | null> {
    const row = await db.queryFirst<CustomTypeRow>(
      'SELECT * FROM custom_task_types WHERE id = ?',
      [id]
    );
    return row ? mapCustomTypeRow(row) : null;
  },

  async getCustomTypeByName(name: string): Promise<CustomTaskType | null> {
    const row = await db.queryFirst<CustomTypeRow>(
      'SELECT * FROM custom_task_types WHERE name = ?',
      [name]
    );
    return row ? mapCustomTypeRow(row) : null;
  },

  async createCustomType(data: NewCustomTaskType): Promise<CustomTaskType> {
    const now = nowISO();
    const id = generateUuid();

    await db.execute(
      `INSERT INTO custom_task_types (id, name, icon, color, defaultDurationMinutes, defaultEnergyLevel, defaultTimeOfDay, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        data.name,
        data.icon ?? null,
        data.color ?? null,
        data.defaultDurationMinutes,
        data.defaultEnergyLevel ?? null,
        data.defaultTimeOfDay,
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

  async updateCustomType(id: string, updates: Partial<NewCustomTaskType>): Promise<void> {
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
    if (updates.defaultDurationMinutes !== undefined) {
      fields.push('defaultDurationMinutes = ?');
      values.push(updates.defaultDurationMinutes);
    }
    if (updates.defaultEnergyLevel !== undefined) {
      fields.push('defaultEnergyLevel = ?');
      values.push(updates.defaultEnergyLevel);
    }
    if (updates.defaultTimeOfDay !== undefined) {
      fields.push('defaultTimeOfDay = ?');
      values.push(updates.defaultTimeOfDay);
    }

    if (fields.length === 0) return;

    fields.push('updatedAt = ?');
    values.push(nowISO());
    values.push(id);

    await db.execute(
      `UPDATE custom_task_types SET ${fields.join(', ')} WHERE id = ?`,
      values
    );
  },

  async deleteCustomType(id: string): Promise<void> {
    await db.execute('DELETE FROM custom_task_types WHERE id = ?', [id]);
  },
};
