/**
 * Schedule optimization service
 * Calls the backend optimizer and returns scheduled times
 */
import { apiClient } from './client';
import { API_ENDPOINTS } from './config';
import type {
  OptimizeScheduleRequest,
  OptimizeScheduleResponse,
  OptimizeTaskData,
  OptimizeEventData,
  OptimizeLocationData,
  OptimizeTravelTimeData,
  OptimizeUserSettings,
} from '@/types/api';
import type { Task, Event, Location, LocationTravelTime } from '@/types/models';

// Default user settings for optimization
const DEFAULT_SETTINGS: OptimizeUserSettings = {
  sleep_weekday_start: '00:30',
  sleep_weekday_end: '08:30',
  sleep_weekend_start: '00:30',
  sleep_weekend_end: '08:30',
  morning_routine_minutes: 60,
  evening_routine_minutes: 60,
  max_outings_per_day: 2,
  travel_default_minutes: 15,
  max_deep_work_minutes_per_day: 240,
  stability_weight: 100,
  w_unscheduled: 10000,
  w_deadline_late: 1000,
  w_priority_bonus: 100,
  w_outing_used: 50,
  w_preference_violation: 25,
};

/**
 * Convert frontend Task to optimizer format
 */
function taskToOptimizeData(task: Task): OptimizeTaskData {
  return {
    id: task.id,
    title: task.title,
    duration_minutes: task.durationMinutes,
    priority: task.priority,
    task_type: task.taskType,
    due_date: task.dueDate,
    location_id: task.locationId,
    time_of_day_preference: task.timeOfDayPreference,
    is_flexible: task.isFlexible,
    must_start_after: task.mustStartAfter,
    must_end_before: task.mustEndBefore,
    can_be_split: task.canBeSplit,
    min_session_minutes: task.minSessionMinutes,
    frequency_type: task.frequencyType,
    frequency_count: task.frequencyCount,
  };
}

/**
 * Convert frontend Event to optimizer format
 */
function eventToOptimizeData(event: Event): OptimizeEventData {
  return {
    id: event.id,
    title: event.title,
    starts_at: event.startsAt,
    ends_at: event.endsAt,
  };
}

/**
 * Convert frontend Location to optimizer format
 */
function locationToOptimizeData(location: Location): OptimizeLocationData {
  return {
    id: location.id,
    name: location.name,
    is_default: location.isDefault,
  };
}

/**
 * Convert frontend LocationTravelTime to optimizer format
 */
function travelTimeToOptimizeData(tt: LocationTravelTime): OptimizeTravelTimeData {
  return {
    from_location_id: tt.fromLocationId,
    to_location_id: tt.toLocationId,
    travel_minutes: tt.travelMinutes,
  };
}

/**
 * Get the Monday of the week containing the given date
 */
function getWeekStart(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay();
  // If Sunday (0), go back 6 days to previous Monday
  // Otherwise go back (day - 1) days
  const diff = day === 0 ? 6 : day - 1;
  d.setDate(d.getDate() - diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

export interface OptimizeOptions {
  tasks: Task[];
  events?: Event[];
  locations?: Location[];
  travelTimes?: LocationTravelTime[];
  settings?: Partial<OptimizeUserSettings>;
  weekStart?: Date;
}

export interface OptimizeResult {
  success: boolean;
  scheduleId?: string;
  generatedAt?: string;
  status?: 'optimal' | 'feasible' | 'infeasible' | 'error';
  scheduledItems?: Array<{
    taskId: string;
    scheduledStart: string;
    scheduledEnd: string;
    locationId: string | null;
  }>;
  unscheduledTaskIds?: string[];
  violations?: Array<{
    ruleId: string;
    ruleName: string;
    severity: 'warning' | 'error';
    message: string;
    affectedTaskIds: string[];
  }>;
  optimizationTimeMs?: number;
  error?: string;
}

/**
 * Schedule optimization service
 */
export const scheduleService = {
  /**
   * Optimize the schedule by sending tasks to the backend
   * Returns scheduled times for each task
   */
  async optimize(options: OptimizeOptions): Promise<OptimizeResult> {
    const {
      tasks,
      events = [],
      locations = [],
      travelTimes = [],
      settings = {},
      weekStart = new Date(),
    } = options;

    // Filter to only flexible, incomplete tasks
    const optimizableTasks = tasks.filter(
      task => task.isFlexible && task.status === 'todo' && !task.isArchived
    );

    if (optimizableTasks.length === 0) {
      return {
        success: true,
        scheduleId: 'no-tasks',
        generatedAt: new Date().toISOString(),
        status: 'optimal',
        scheduledItems: [],
        unscheduledTaskIds: [],
        violations: [],
        optimizationTimeMs: 0,
      };
    }

    // Build request
    const request: OptimizeScheduleRequest = {
      week_start: getWeekStart(weekStart).toISOString(),
      tasks: optimizableTasks.map(taskToOptimizeData),
      events: events.map(eventToOptimizeData),
      locations: locations.map(locationToOptimizeData),
      travel_times: travelTimes.map(travelTimeToOptimizeData),
      settings: { ...DEFAULT_SETTINGS, ...settings },
    };

    try {
      const response = await apiClient.post<OptimizeScheduleResponse>(
        API_ENDPOINTS.PLANNER_SOLVE_INLINE,
        request
      );

      if (!response.success || !response.data) {
        return {
          success: false,
          error: 'Failed to get optimization response',
        };
      }

      const data = response.data;

      return {
        success: data.status === 'optimal' || data.status === 'feasible',
        scheduleId: data.id,
        generatedAt: data.generated_at,
        status: data.status,
        scheduledItems: data.scheduled_items.map(item => ({
          taskId: item.task_id,
          scheduledStart: item.scheduled_start,
          scheduledEnd: item.scheduled_end,
          locationId: item.location_id,
        })),
        unscheduledTaskIds: data.unscheduled_tasks,
        violations: data.constraint_violations.map(v => ({
          ruleId: v.rule_id,
          ruleName: v.rule_name,
          severity: v.severity,
          message: v.message,
          affectedTaskIds: v.affected_task_ids,
        })),
        optimizationTimeMs: data.optimization_time_ms,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  },
};
