/**
 * Data models for Second Brain app
 * All timestamps are ISO 8601 datetime strings
 */

// ==================== SECTIONS ====================

export interface Section {
  id: string;
  name: string;
  icon: string | null;
  color: string | null;
  orderIndex: number;
  isSystem: boolean;
  systemKey: string | null;
  createdAt: string;
  updatedAt: string;
}

export type NewSection = Omit<Section, 'id' | 'createdAt' | 'updatedAt' | 'isSystem' | 'systemKey'>;

// ==================== GOALS ====================

export type GoalStatus = 'active' | 'completed' | 'paused';

export interface Goal {
  id: string;
  sectionId: string;
  title: string;
  description: string | null;
  targetDate: string | null;
  status: GoalStatus;
  isArchived: boolean;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type NewGoal = Omit<Goal, 'id' | 'createdAt' | 'updatedAt' | 'isArchived' | 'archivedAt'>;

// ==================== TASKS ====================

export type TaskStatus = 'todo' | 'done';
export type EnergyLevel = 'low' | 'med' | 'high';

// Task types for scheduling optimization (user-customizable categories)
export type TaskType =
  | 'general'        // Default type
  | 'non_negotiable' // Must happen (hygiene, meals)
  | 'exercise'       // Physical activity
  | 'deep_work'      // Focus-intensive work
  | 'shallow_work'   // Admin, emails, easy tasks
  | 'hobby'          // Personal interests
  | 'social'         // Meetings, calls, hangouts
  | 'rest'           // Breaks, naps
  | 'cleaning'       // Household chores
  | 'commute'        // Travel time
  | 'custom';        // User-defined type

// Frequency for recurring scheduling
export type FrequencyType = 'once' | 'daily' | 'weekly' | 'custom';

// Time of day preference for scheduling
export type TimeOfDayPreference = 'any' | 'morning' | 'afternoon' | 'evening' | 'night';

export interface Task {
  id: string;
  sectionId: string;
  goalId: string | null;
  parentTaskId: string | null;
  sortIndex: number;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: number; // 1-5
  effort: number; // 1-5
  durationMinutes: number;
  dueDate: string | null;
  scheduledStart: string | null;
  scheduledEnd: string | null;
  energyLevel: EnergyLevel | null;
  timeWindowStart: string | null;
  timeWindowEnd: string | null;
  reminderEnabled: boolean;
  reminderOffsetMinutes: number;
  reminderNotificationId: string | null;
  isArchived: boolean;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;

  // === NEW: Scheduling Optimization Attributes ===
  taskType: TaskType;
  customTypeName: string | null;        // For 'custom' taskType
  locationId: string | null;            // Reference to Location
  frequencyType: FrequencyType;
  frequencyCount: number;               // Times per week (for 'weekly') or per day (for 'daily')
  frequencyDays: number[] | null;       // Specific days [0-6] for 'custom' frequency
  timeOfDayPreference: TimeOfDayPreference;
  isFlexible: boolean;                  // Can be rescheduled by optimizer
  mustStartAfter: string | null;        // Time constraint HH:MM
  mustEndBefore: string | null;         // Time constraint HH:MM
  canBeSplit: boolean;                  // Can be broken into multiple sessions
  minSessionMinutes: number | null;     // Minimum session length if split

  // === Exercise Session Link ===
  sessionTypeId: string | null;         // Reference to SessionType for exercise tasks
}

export type NewTask = Omit<Task, 'id' | 'createdAt' | 'updatedAt' | 'isArchived' | 'archivedAt'>;

// ==================== TASK DEPENDENCIES ====================

export interface TaskDependency {
  id: string;
  taskId: string;           // The task that has dependencies
  dependsOnTaskId: string;  // The task it depends on (must be completed first)
  createdAt: string;
}

export type NewTaskDependency = Omit<TaskDependency, 'id' | 'createdAt'>;

// ==================== NOTES ====================

export interface Note {
  id: string;
  sectionId: string;
  taskId: string | null;
  title: string;
  content: string;
  isArchived: boolean;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type NewNote = Omit<Note, 'id' | 'createdAt' | 'updatedAt' | 'isArchived' | 'archivedAt'>;

// ==================== EVENTS ====================

export interface Event {
  id: string;
  sectionId: string;
  title: string;
  startsAt: string;
  endsAt: string;
  location: string | null;
  createdAt: string;
  updatedAt: string;
}

export type NewEvent = Omit<Event, 'id' | 'createdAt' | 'updatedAt'>;

// ==================== DECKS ====================

export interface Deck {
  id: string;
  title: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
}

export type NewDeck = Omit<Deck, 'id' | 'createdAt' | 'updatedAt'>;

// ==================== CARDS ====================

export interface Card {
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

export type NewCard = Omit<Card, 'id' | 'createdAt' | 'updatedAt' | 'dueAt' | 'intervalDays' | 'easeFactor' | 'repetitions' | 'lapses' | 'lastReviewedAt'>;

export type CardRating = 'again' | 'hard' | 'good' | 'easy';

// ==================== NEWS TOPICS ====================

export interface NewsTopic {
  id: string;
  topic: string;
  enabled: boolean;
}

export type NewNewsTopic = Omit<NewsTopic, 'id'>;

// ==================== TODO FILTER ====================

export type TodoFilter = 'today' | 'upcoming' | 'overdue' | 'all';

// ==================== CALENDAR VIEW MODE ====================

export type CalendarViewMode = 'day' | '3days' | 'week' | 'month';

// ==================== CAPTURE TYPE ====================

export type CaptureType = 'task' | 'note' | 'event';

// ==================== LOCATIONS (for scheduling) ====================

// Venue type for locations (used for exercise scheduling)
export type VenueType = 'gym' | 'studio' | 'outdoor' | 'home' | 'pool' | 'other';

export interface Location {
  id: string;
  name: string;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  icon: string | null;                  // FontAwesome icon name
  color: string | null;                 // Hex color
  isDefault: boolean;                   // Default location (e.g., "Home")
  sortIndex: number;
  // Venue-specific fields (for exercise scheduling)
  venueType: VenueType | null;          // Type of venue
  alwaysAvailable: boolean;             // true for outdoor routes (running)
  createdAt: string;
  updatedAt: string;
}

export type NewLocation = Omit<Location, 'id' | 'createdAt' | 'updatedAt'>;

// Travel time between locations
export interface LocationTravelTime {
  id: string;
  fromLocationId: string;
  toLocationId: string;
  travelMinutes: number;                // One-way travel time
  travelMode: 'driving' | 'transit' | 'walking' | 'cycling';
  createdAt: string;
  updatedAt: string;
}

export type NewLocationTravelTime = Omit<LocationTravelTime, 'id' | 'createdAt' | 'updatedAt'>;

// ==================== SCHEDULING RULES (user constraints) ====================

// Rule types for the optimizer
export type SchedulingRuleType =
  | 'sequence'           // Task A must come before/after Task B
  | 'time_block'         // Block specific hours for task types
  | 'max_duration'       // Max consecutive duration for a task type
  | 'min_gap'            // Minimum gap between task types
  | 'location_group'     // Group tasks by location
  | 'energy_match'       // Match tasks to energy levels by time
  | 'custom';

// Operators for rule conditions
export type RuleOperator = 'before' | 'after' | 'same_day' | 'different_day' | 'within_hours';

export interface SchedulingRule {
  id: string;
  name: string;
  description: string | null;
  ruleType: SchedulingRuleType;
  isActive: boolean;
  priority: number;                     // Higher = more important (1-10)

  // Rule configuration (JSON structure depends on ruleType)
  // For 'sequence': { sourceTaskType, targetTaskType, operator, gapMinutes? }
  // For 'time_block': { taskType, startTime, endTime, days[] }
  // For 'max_duration': { taskType, maxMinutes }
  // For 'min_gap': { taskType, gapMinutes }
  // For 'energy_match': { timeRanges: [{ start, end, energyLevel }] }
  config: SchedulingRuleConfig;

  sortIndex: number;
  createdAt: string;
  updatedAt: string;
}

export type NewSchedulingRule = Omit<SchedulingRule, 'id' | 'createdAt' | 'updatedAt'>;

// Configuration types for different rule types
export interface SequenceRuleConfig {
  type: 'sequence';
  sourceTaskType: TaskType | string;    // The task that has the constraint
  targetTaskType: TaskType | string;    // The task it relates to
  operator: RuleOperator;
  gapMinutes?: number;                  // Optional gap between tasks
}

export interface TimeBlockRuleConfig {
  type: 'time_block';
  taskTypes: TaskType[];                // Task types allowed in this block
  startTime: string;                    // HH:MM
  endTime: string;                      // HH:MM
  days: number[];                       // [0-6] where 0=Sunday
}

export interface MaxDurationRuleConfig {
  type: 'max_duration';
  taskType: TaskType;
  maxMinutes: number;
  requireBreakMinutes?: number;         // Break required after max duration
}

export interface MinGapRuleConfig {
  type: 'min_gap';
  taskType: TaskType;
  gapMinutes: number;
  betweenSameType: boolean;             // Gap between same type tasks
}

export interface EnergyMatchRuleConfig {
  type: 'energy_match';
  timeRanges: {
    startTime: string;                  // HH:MM
    endTime: string;                    // HH:MM
    preferredEnergy: EnergyLevel;
    days?: number[];                    // Optional: specific days
  }[];
}

export interface LocationGroupRuleConfig {
  type: 'location_group';
  locationId: string;
  minimizeTransitions: boolean;         // Try to batch tasks at same location
  maxTransitionsPerDay?: number;
}

export interface CustomRuleConfig {
  type: 'custom';
  expression: string;                   // Custom constraint expression for CP-SAT
  variables: Record<string, any>;
}

export type SchedulingRuleConfig =
  | SequenceRuleConfig
  | TimeBlockRuleConfig
  | MaxDurationRuleConfig
  | MinGapRuleConfig
  | EnergyMatchRuleConfig
  | LocationGroupRuleConfig
  | CustomRuleConfig;

// ==================== TASK SEQUENCES (ordering) ====================

// Explicit task-to-task ordering (e.g., "moisturizer after shower")
export interface TaskSequence {
  id: string;
  predecessorTaskId: string;            // Task that must come first
  successorTaskId: string;              // Task that must come after
  gapMinutes: number | null;            // Optional gap between tasks
  mustBeConsecutive: boolean;           // If true, no tasks in between
  createdAt: string;
}

export type NewTaskSequence = Omit<TaskSequence, 'id' | 'createdAt'>;

// ==================== CUSTOM TASK TYPES ====================

// User-defined task types beyond the built-in ones
export interface CustomTaskType {
  id: string;
  name: string;
  icon: string | null;
  color: string | null;
  defaultDurationMinutes: number;
  defaultEnergyLevel: EnergyLevel | null;
  defaultTimeOfDay: TimeOfDayPreference;
  createdAt: string;
  updatedAt: string;
}

export type NewCustomTaskType = Omit<CustomTaskType, 'id' | 'createdAt' | 'updatedAt'>;

// ==================== SCHEDULING OUTPUT ====================

// Result from the optimizer (for display/review)
export interface ScheduleOptimizationResult {
  id: string;
  generatedAt: string;
  startDate: string;
  endDate: string;
  status: 'optimal' | 'feasible' | 'infeasible' | 'error';
  scheduledItems: ScheduledItem[];
  unscheduledTasks: string[];           // Task IDs that couldn't be scheduled
  constraintViolations: ConstraintViolation[];
  optimizationTimeMs: number;
}

export interface ScheduledItem {
  taskId: string;
  routineId?: string;                   // If scheduling a routine
  scheduledStart: string;
  scheduledEnd: string;
  locationId: string | null;
  isLocked: boolean;                    // User confirmed this slot
}

export interface ConstraintViolation {
  ruleId: string;
  ruleName: string;
  severity: 'warning' | 'error';
  message: string;
  affectedTaskIds: string[];
}

// ==================== FOCUS TIME BLOCKS ====================

// Computed type for calendar display
export interface FocusTimeBlock {
  id: string;                 // Composite: timeblock-${ruleId}-${dateYYYYMMDD}
  ruleId: string;             // Reference to SchedulingRule
  ruleName: string;           // Display name from rule
  taskTypes: TaskType[];      // Allowed task types
  date: Date;                 // Specific date this block applies to
  startTime: Date;            // Full datetime for display
  endTime: Date;              // Full datetime for display
  color: string;              // From primary taskType
  icon: string;               // From primary taskType
}

// For modal task suggestions
export interface SuggestedTask {
  task: Task;
  matchScore: number;         // 0-100 priority ranking
  matchReasons: string[];     // e.g., ["Matches task type", "Due soon"]
}

// ==================== EXERCISE / TRAINING ====================

// Intensity level for workout load tracking
export type IntensityLevel = 1 | 2 | 3 | 4 | 5;

// Muscle groups for recovery tracking
export type MuscleGroup =
  | 'legs'
  | 'back'
  | 'chest'
  | 'shoulders'
  | 'arms'
  | 'core'
  | 'cardio'
  | 'full_body';

// Training activity (workout type definition)
export interface TrainingActivity {
  id: string;
  parentActivityId: string | null;        // For sub-activities (e.g., "Upper Body" under "Gym")
  name: string;                           // "Boxing", "Running", "Gym", "Upper Body"
  notes: string | null;                   // Workout details, exercises, instructions
  icon: string | null;                    // FontAwesome icon
  color: string | null;                   // Hex color (inherits from parent if null)
  defaultDurationMinutes: number;
  defaultLocationId: string | null;       // Default venue
  requiresClass: boolean;                 // true = needs class schedule
  intensityLevel: IntensityLevel;         // For load tracking
  muscleGroups: MuscleGroup[] | null;     // For recovery calculation
  isActive: boolean;
  sortIndex: number;
  createdAt: string;
  updatedAt: string;
}

export type NewTrainingActivity = Omit<TrainingActivity, 'id' | 'createdAt' | 'updatedAt'>;

// Weekly training target per activity
export interface WeeklyTrainingTarget {
  id: string;
  activityId: string;                     // Reference to TrainingActivity
  targetCount: number;                    // Times per week (e.g., 3)
  minDurationMinutes: number | null;      // Minimum session length
  preferredDays: number[] | null;         // [0-6], null = any day
  preferredTimeOfDay: TimeOfDayPreference;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export type NewWeeklyTrainingTarget = Omit<WeeklyTrainingTarget, 'id' | 'createdAt' | 'updatedAt'>;

// Class schedule (fixed times at venues)
export interface ClassSchedule {
  id: string;
  activityId: string;                     // Which training activity
  locationId: string;                     // Which venue
  dayOfWeek: number;                      // 0=Sun, 1=Mon, etc.
  startTime: string;                      // "18:00" format
  endTime: string;                        // "19:00" format
  className: string | null;               // "Beginners Boxing"
  instructor: string | null;
  isActive: boolean;
  validFrom: string | null;               // Schedule validity start
  validUntil: string | null;              // Schedule validity end
  createdAt: string;
  updatedAt: string;
}

export type NewClassSchedule = Omit<ClassSchedule, 'id' | 'createdAt' | 'updatedAt'>;

// Venue operating hours
export interface VenueHours {
  id: string;
  locationId: string;                     // Reference to Location
  dayOfWeek: number;                      // 0-6
  openTime: string | null;                // null = closed that day
  closeTime: string | null;
  isOpen: boolean;                        // Quick flag
  createdAt: string;
  updatedAt: string;
}

export type NewVenueHours = Omit<VenueHours, 'id' | 'createdAt' | 'updatedAt'>;

// Workout log (completed workout tracking)
export interface WorkoutLog {
  id: string;
  activityId: string;                     // Reference to TrainingActivity
  completedAt: string;                    // ISO datetime
  durationMinutes: number;
  perceivedEffort: number;                // RPE scale 1-10
  notes: string | null;
  weekNumber: number;                     // ISO week for filtering
  yearNumber: number;                     // Year for filtering
  createdAt: string;
  updatedAt: string;
}

export type NewWorkoutLog = Omit<WorkoutLog, 'id' | 'createdAt' | 'updatedAt'>;

// Weekly progress (computed, not stored)
export interface WeeklyProgress {
  activityId: string;
  activityName: string;
  activityColor: string | null;
  activityIcon: string | null;
  target: number;
  completed: number;
  percentage: number;
}

// ==================== WORKOUT EXERCISES ====================

// Exercise record within a workout type (template)
// Stores exercise details that can be edited/progressed over time
export interface WorkoutExercise {
  id: string;
  activityId: string;                     // Reference to TrainingActivity (workout type)
  name: string;                           // Exercise name (e.g., "Bench Press", "Squats")
  sortIndex: number;                      // Order within the workout
  sets: number | null;                    // Number of sets
  reps: number | null;                    // Reps per set (or target reps)
  weight: number | null;                  // Weight in user's preferred unit
  weightUnit: 'kg' | 'lbs' | null;        // Weight unit
  durationSeconds: number | null;         // Duration for timed exercises
  restSeconds: number | null;             // Rest between sets
  intensity: number | null;               // Intensity 1-10
  notes: string | null;                   // Exercise-specific notes/instructions
  createdAt: string;
  updatedAt: string;
}

export type NewWorkoutExercise = Omit<WorkoutExercise, 'id' | 'createdAt' | 'updatedAt'>;

// ==================== SPORTS & SESSION TYPES (NEW EXERCISE SYSTEM) ====================

// Sport (replaces TrainingActivity root-level)
export interface Sport {
  id: string;
  name: string;                    // "Gym", "Running", "Boxing"
  icon: string | null;             // FontAwesome icon
  color: string | null;            // Hex color
  sortIndex: number;
  isActive: boolean;
  weeklyGoal: number | null;       // Sport-level goal: "Train Gym 4x/week"
  preferredTimeOfDay: TimeOfDayPreference; // Scheduling hint
  createdAt: string;
  updatedAt: string;
}

export type NewSport = Omit<Sport, 'id' | 'createdAt' | 'updatedAt'>;

// Scheduling mode for session types
export type SchedulingMode = 'FLEX' | 'FIXED_OPTIONS';

// SessionType (replaces TrainingActivity children)
export interface SessionType {
  id: string;
  sportId: string;                 // Reference to Sport
  name: string;                    // "Upper Body", "Easy Run", "Sparring"
  schedulingMode: SchedulingMode;  // FLEX or FIXED_OPTIONS
  defaultDurationMinutes: number;
  defaultLocationId: string | null;
  intensityLevel: IntensityLevel;
  muscleGroups: MuscleGroup[] | null;
  icon: string | null;             // Inherits from sport if null
  color: string | null;            // Inherits from sport if null
  sortIndex: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export type NewSessionType = Omit<SessionType, 'id' | 'createdAt' | 'updatedAt'>;

// Exercise goal for session types (represents OPTIONAL MINIMUM per session type)
// Session type minimums must add up to <= the sport's weeklyGoal
export interface ExerciseGoal {
  id: string;
  sessionTypeId: string;           // Reference to SessionType
  minPerWeek: number;              // Minimum times per week (e.g., 1 for "at least 1 upper body session")
  preferredDays: number[] | null;  // [1,3,5] for Mon/Wed/Fri
  preferredTimeOfDay: TimeOfDayPreference;
  minDurationMinutes: number | null;
  maxDurationMinutes: number | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export type NewExerciseGoal = Omit<ExerciseGoal, 'id' | 'createdAt' | 'updatedAt'>;

// Result for individual exercise within a session log
export interface ExerciseResult {
  exerciseId: string;              // Reference to WorkoutExercise template
  actualSets: number | null;
  actualReps: number[] | null;     // Array for each set
  actualWeight: number | null;
  actualDuration: number | null;
  notes: string | null;
}

// Session log (enhanced workout log)
export interface SessionLog {
  id: string;
  sessionTypeId: string;           // Reference to SessionType
  taskId: string | null;           // Reference to scheduled Task (if any)
  completedAt: string;
  durationMinutes: number;
  perceivedEffort: number;         // RPE 1-10
  notes: string | null;
  exerciseResults: ExerciseResult[] | null;  // Actual performance
  weekNumber: number;
  yearNumber: number;
  createdAt: string;
  updatedAt: string;
}

export type NewSessionLog = Omit<SessionLog, 'id' | 'createdAt' | 'updatedAt'>;

// Sport progress for weekly tracking (sport-level goals with session type minimums)
export interface SportProgress {
  sportId: string;
  sportName: string;
  sportColor: string | null;
  sportIcon: string | null;

  // Sport-level progress
  sportGoal: number;               // The sport's weeklyGoal (e.g., 4)
  sportCompleted: number;          // Total sessions logged this week (any type counts)
  sportPercentage: number;         // Percentage toward sport goal

  // Minimum requirements tracking
  minimumsTotal: number;           // Sum of session type mins (e.g., 2)
  minimumsMet: number;             // How many minimums satisfied (e.g., 1)
  flexibleRemaining: number;       // sportGoal - sportCompleted

  // Per-session-type breakdown
  sessionTypeProgress: SessionTypeMinProgress[];
}

// Individual session type minimum progress
export interface SessionTypeMinProgress {
  sessionTypeId: string;
  sessionTypeName: string;
  minRequired: number;             // From ExerciseGoal minPerWeek (0 if none)
  completed: number;               // From SessionLogs this week
  minSatisfied: boolean;           // completed >= minRequired
}

// Session type progress for weekly tracking
export interface SessionTypeProgress {
  sessionTypeId: string;
  sessionTypeName: string;
  sportId: string;
  sportName: string;
  color: string | null;
  icon: string | null;
  target: number;
  completed: number;
  percentage: number;
}
