import type {
  SchedulingRule,
  TimeBlockRuleConfig,
  FocusTimeBlock,
  SuggestedTask,
  Task,
  TaskType,
} from '@/types/models';
import { TASK_TYPE_VISUALS } from '@/constants/TaskTypeVisuals';

/**
 * Generates FocusTimeBlock instances for a date range based on scheduling rules.
 * This is a pure frontend function - no backend calls.
 */
export function generateTimeBlocksForDateRange(
  rules: SchedulingRule[],
  startDate: Date,
  endDate: Date
): FocusTimeBlock[] {
  const blocks: FocusTimeBlock[] = [];

  // Filter to active time_block rules only
  const timeBlockRules = rules.filter(
    r => r.ruleType === 'time_block' && r.isActive
  );

  // Iterate through each day in range
  const currentDate = new Date(startDate);
  currentDate.setHours(0, 0, 0, 0);

  const endDateCopy = new Date(endDate);
  endDateCopy.setHours(0, 0, 0, 0);

  while (currentDate < endDateCopy) {
    const dayOfWeek = currentDate.getDay();

    for (const rule of timeBlockRules) {
      const config = rule.config as TimeBlockRuleConfig;

      // Check if this rule applies to current day of week
      if (config.days && config.days.includes(dayOfWeek)) {
        const block = createBlockFromRule(rule, config, currentDate);
        blocks.push(block);
      }
    }

    currentDate.setDate(currentDate.getDate() + 1);
  }

  return blocks;
}

/**
 * Creates a FocusTimeBlock from a rule and date
 */
function createBlockFromRule(
  rule: SchedulingRule,
  config: TimeBlockRuleConfig,
  date: Date
): FocusTimeBlock {
  const dateStr = formatDateYYYYMMDD(date);

  // Parse start/end times
  const [startHour, startMinute] = config.startTime.split(':').map(Number);
  const [endHour, endMinute] = config.endTime.split(':').map(Number);

  const startTime = new Date(date);
  startTime.setHours(startHour, startMinute, 0, 0);

  const endTime = new Date(date);
  endTime.setHours(endHour, endMinute, 0, 0);

  // Get visual from primary task type (first in array)
  const primaryType = config.taskTypes[0] || 'general';
  const visual = TASK_TYPE_VISUALS[primaryType] || TASK_TYPE_VISUALS.general;

  return {
    id: `timeblock-${rule.id}-${dateStr}`,
    ruleId: rule.id,
    ruleName: rule.name,
    taskTypes: config.taskTypes,
    date: new Date(date),
    startTime,
    endTime,
    color: visual.color,
    icon: visual.icon,
  };
}

/**
 * Gets suggested tasks for a time block, sorted by match score.
 */
export function getTasksForTimeBlock(
  block: FocusTimeBlock,
  allTasks: Task[]
): SuggestedTask[] {
  const now = new Date();

  // Filter to todo tasks only
  const todoTasks = allTasks.filter(t => t.status === 'todo' && !t.isArchived);

  // Calculate scores for each task
  const scored = todoTasks
    .map(task => {
      const { score, reasons } = calculateMatchScore(task, block, now);
      return { task, matchScore: score, matchReasons: reasons };
    })
    .filter(item => item.matchScore > 0)
    .sort((a, b) => b.matchScore - a.matchScore)
    .slice(0, 10);

  return scored;
}

/**
 * Calculates how well a task matches a time block.
 * Returns score (0-100+) and match reasons.
 */
export function calculateMatchScore(
  task: Task,
  block: FocusTimeBlock,
  now: Date
): { score: number; reasons: string[] } {
  let score = 0;
  const reasons: string[] = [];

  // Required: Task type must match
  if (!block.taskTypes.includes(task.taskType)) {
    return { score: 0, reasons: [] };
  }

  // +40 points for task type match
  score += 40;
  reasons.push(`Matches ${task.taskType.replace('_', ' ')}`);

  // +20/+10 for time of day preference match
  const timeMatch = getTimeOfDayMatch(block.startTime, task.timeOfDayPreference);
  if (timeMatch.matches) {
    score += timeMatch.points;
    if (task.timeOfDayPreference !== 'any') {
      reasons.push(`${task.timeOfDayPreference} preference`);
    }
  }

  // Due date scoring
  if (task.dueDate) {
    const dueDate = new Date(task.dueDate);
    const hoursUntilDue = (dueDate.getTime() - now.getTime()) / (1000 * 60 * 60);

    if (hoursUntilDue <= 24 && hoursUntilDue > 0) {
      score += 20;
      reasons.push('Due within 24h');
    } else if (hoursUntilDue <= 48 && hoursUntilDue > 0) {
      score += 15;
      reasons.push('Due within 48h');
    } else if (hoursUntilDue <= 0) {
      score += 25; // Overdue tasks get even higher priority
      reasons.push('Overdue');
    }
  }

  // Priority scoring
  if (task.priority <= 2) {
    score += 10;
    reasons.push('High priority');
  } else if (task.priority === 3) {
    score += 5;
  }

  // Location compatibility (null means any location)
  if (!task.locationId) {
    score += 10;
  }

  // Not already scheduled bonus
  if (!task.scheduledStart) {
    score += 5;
    reasons.push('Unscheduled');
  }

  return { score, reasons };
}

/**
 * Matches block start time to time-of-day preference
 */
function getTimeOfDayMatch(
  blockStart: Date,
  preference: string
): { matches: boolean; points: number } {
  const hour = blockStart.getHours();

  // Determine which time of day the block is in
  let blockTimeOfDay: string;
  if (hour >= 6 && hour < 12) {
    blockTimeOfDay = 'morning';
  } else if (hour >= 12 && hour < 18) {
    blockTimeOfDay = 'afternoon';
  } else if (hour >= 18 && hour < 22) {
    blockTimeOfDay = 'evening';
  } else {
    blockTimeOfDay = 'night';
  }

  if (preference === 'any') {
    return { matches: true, points: 10 };
  }

  if (preference === blockTimeOfDay) {
    return { matches: true, points: 20 };
  }

  return { matches: true, points: 0 };
}

/**
 * Helper to format date as YYYYMMDD
 */
function formatDateYYYYMMDD(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}${month}${day}`;
}
