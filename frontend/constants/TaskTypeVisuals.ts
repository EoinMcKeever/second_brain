import type { TaskType } from '@/types/models';

export const TASK_TYPE_VISUALS: Record<TaskType, { color: string; icon: string }> = {
  general:        { color: '#6B8EC9', icon: 'tasks' },
  non_negotiable: { color: '#D97066', icon: 'exclamation-circle' },
  exercise:       { color: '#E74C3C', icon: 'heartbeat' },
  deep_work:      { color: '#9B59B6', icon: 'lightbulb-o' },
  shallow_work:   { color: '#3498DB', icon: 'envelope' },
  hobby:          { color: '#2ECC71', icon: 'gamepad' },
  social:         { color: '#F39C12', icon: 'users' },
  rest:           { color: '#1ABC9C', icon: 'bed' },
  cleaning:       { color: '#95A5A6', icon: 'home' },
  commute:        { color: '#34495E', icon: 'car' },
  custom:         { color: '#7F8C8D', icon: 'tag' },
};

export function getTaskTypeVisual(taskType: TaskType): { color: string; icon: string } {
  return TASK_TYPE_VISUALS[taskType] || TASK_TYPE_VISUALS.general;
}
