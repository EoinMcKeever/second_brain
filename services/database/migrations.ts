/**
 * Database migrations for Second Brain app
 * Version 5: Complete schema rewrite
 */

export const CURRENT_VERSION = 22;

export const migrations: Record<number, string> = {
  // Previous migrations kept for reference but will be skipped on fresh install
  1: `SELECT 1;`, // Placeholder - original schema
  2: `SELECT 1;`, // Placeholder - sections
  3: `SELECT 1;`, // Placeholder - ideas links
  4: `SELECT 1;`, // Placeholder - goals/tasks restructure

  // Version 5: Complete rewrite with new schema
  5: `
    -- Drop all old tables
    DROP TABLE IF EXISTS ideas;
    DROP TABLE IF EXISTS tasks;
    DROP TABLE IF EXISTS goals;
    DROP TABLE IF EXISTS notes;
    DROP TABLE IF EXISTS events;
    DROP TABLE IF EXISTS routines;
    DROP TABLE IF EXISTS documents;
    DROP TABLE IF EXISTS sections;
    DROP TABLE IF EXISTS section_notes;

    -- Sections table
    CREATE TABLE sections (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      icon TEXT,
      color TEXT,
      orderIndex INTEGER NOT NULL DEFAULT 0,
      isSystem INTEGER NOT NULL DEFAULT 0,
      systemKey TEXT,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    -- Insert system Inbox section
    INSERT INTO sections (id, name, icon, color, orderIndex, isSystem, systemKey, createdAt, updatedAt)
    VALUES ('inbox', 'Inbox', 'tray', '#6B8EC9', 0, 1, 'INBOX', datetime('now'), datetime('now'));

    -- Goals table
    CREATE TABLE goals (
      id TEXT PRIMARY KEY,
      sectionId TEXT NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT,
      targetDate TEXT,
      status TEXT NOT NULL DEFAULT 'active',
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    -- Tasks table
    CREATE TABLE tasks (
      id TEXT PRIMARY KEY,
      sectionId TEXT NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
      goalId TEXT REFERENCES goals(id) ON DELETE SET NULL,
      parentTaskId TEXT REFERENCES tasks(id) ON DELETE CASCADE,
      sortIndex INTEGER NOT NULL DEFAULT 0,
      title TEXT NOT NULL,
      description TEXT,
      status TEXT NOT NULL DEFAULT 'todo',
      priority INTEGER NOT NULL DEFAULT 3,
      effort INTEGER NOT NULL DEFAULT 3,
      durationMinutes INTEGER NOT NULL DEFAULT 30,
      dueDate TEXT,
      scheduledStart TEXT,
      scheduledEnd TEXT,
      energyLevel TEXT,
      timeWindowStart TEXT,
      timeWindowEnd TEXT,
      reminderEnabled INTEGER NOT NULL DEFAULT 1,
      reminderOffsetMinutes INTEGER NOT NULL DEFAULT 5,
      reminderNotificationId TEXT,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    -- Notes table
    CREATE TABLE notes (
      id TEXT PRIMARY KEY,
      sectionId TEXT NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    -- Events table
    CREATE TABLE events (
      id TEXT PRIMARY KEY,
      sectionId TEXT NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      startsAt TEXT NOT NULL,
      endsAt TEXT NOT NULL,
      location TEXT,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    -- Decks table
    CREATE TABLE decks (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    -- Cards table
    CREATE TABLE cards (
      id TEXT PRIMARY KEY,
      deckId TEXT NOT NULL REFERENCES decks(id) ON DELETE CASCADE,
      front TEXT NOT NULL,
      back TEXT NOT NULL,
      dueAt TEXT NOT NULL,
      intervalDays INTEGER NOT NULL DEFAULT 1,
      easeFactor REAL NOT NULL DEFAULT 2.5,
      repetitions INTEGER NOT NULL DEFAULT 0,
      lapses INTEGER NOT NULL DEFAULT 0,
      lastReviewedAt TEXT,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    -- News topics table
    CREATE TABLE news_topics (
      id TEXT PRIMARY KEY,
      topic TEXT NOT NULL,
      enabled INTEGER NOT NULL DEFAULT 1
    );

    -- Indexes for performance
    CREATE INDEX idx_tasks_sectionId ON tasks(sectionId);
    CREATE INDEX idx_tasks_goalId ON tasks(goalId);
    CREATE INDEX idx_tasks_parentTaskId ON tasks(parentTaskId);
    CREATE INDEX idx_tasks_status ON tasks(status);
    CREATE INDEX idx_tasks_dueDate ON tasks(dueDate);
    CREATE INDEX idx_tasks_scheduledStart ON tasks(scheduledStart);
    CREATE INDEX idx_goals_sectionId ON goals(sectionId);
    CREATE INDEX idx_notes_sectionId ON notes(sectionId);
    CREATE INDEX idx_events_sectionId ON events(sectionId);
    CREATE INDEX idx_events_startsAt ON events(startsAt);
    CREATE INDEX idx_cards_deckId ON cards(deckId);
    CREATE INDEX idx_cards_dueAt ON cards(dueAt);
  `,

  // Version 6: Task dependencies
  6: `
    -- Task dependencies table (many-to-many)
    -- A task can depend on multiple other tasks
    -- A task cannot be completed until all its dependencies are done
    CREATE TABLE task_dependencies (
      id TEXT PRIMARY KEY,
      taskId TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
      dependsOnTaskId TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
      createdAt TEXT NOT NULL,
      UNIQUE(taskId, dependsOnTaskId)
    );

    -- Indexes for fast lookups
    CREATE INDEX idx_task_dependencies_taskId ON task_dependencies(taskId);
    CREATE INDEX idx_task_dependencies_dependsOnTaskId ON task_dependencies(dependsOnTaskId);
  `,

  // Version 7: Fix Inbox icon (tray is not a valid FontAwesome icon)
  7: `
    UPDATE sections SET icon = 'inbox' WHERE id = 'inbox' AND icon = 'tray';
  `,

  // Version 8: Sync infrastructure for backend API integration
  8: `
    -- App settings table for key-value storage
    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    -- Pending changes queue for offline sync
    CREATE TABLE IF NOT EXISTS pending_changes (
      id TEXT PRIMARY KEY,
      entityType TEXT NOT NULL,
      entityId TEXT NOT NULL,
      operation TEXT NOT NULL,
      data TEXT NOT NULL,
      createdAt TEXT NOT NULL,
      retryCount INTEGER DEFAULT 0,
      lastError TEXT
    );

    -- Sync conflicts table for conflict resolution
    CREATE TABLE IF NOT EXISTS sync_conflicts (
      id TEXT PRIMARY KEY,
      entityType TEXT NOT NULL,
      entityId TEXT NOT NULL,
      localData TEXT NOT NULL,
      serverData TEXT NOT NULL,
      localVersion INTEGER NOT NULL,
      serverVersion INTEGER NOT NULL,
      conflictedAt TEXT NOT NULL,
      resolved INTEGER DEFAULT 0
    );

    -- Generated news cache table
    CREATE TABLE IF NOT EXISTS generated_news (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      summary TEXT,
      content TEXT NOT NULL,
      topic TEXT NOT NULL,
      source TEXT,
      publishedAt TEXT NOT NULL,
      relevanceScore REAL DEFAULT 0,
      generatedAt TEXT NOT NULL,
      isRead INTEGER DEFAULT 0
    );

    -- Add sync columns to sections
    ALTER TABLE sections ADD COLUMN syncStatus TEXT DEFAULT 'pending_sync';
    ALTER TABLE sections ADD COLUMN lastSyncedAt TEXT;
    ALTER TABLE sections ADD COLUMN serverVersion INTEGER DEFAULT 0;
    ALTER TABLE sections ADD COLUMN localVersion INTEGER DEFAULT 1;

    -- Add sync columns to goals
    ALTER TABLE goals ADD COLUMN syncStatus TEXT DEFAULT 'pending_sync';
    ALTER TABLE goals ADD COLUMN lastSyncedAt TEXT;
    ALTER TABLE goals ADD COLUMN serverVersion INTEGER DEFAULT 0;
    ALTER TABLE goals ADD COLUMN localVersion INTEGER DEFAULT 1;

    -- Add sync columns to tasks
    ALTER TABLE tasks ADD COLUMN syncStatus TEXT DEFAULT 'pending_sync';
    ALTER TABLE tasks ADD COLUMN lastSyncedAt TEXT;
    ALTER TABLE tasks ADD COLUMN serverVersion INTEGER DEFAULT 0;
    ALTER TABLE tasks ADD COLUMN localVersion INTEGER DEFAULT 1;

    -- Add sync columns to notes
    ALTER TABLE notes ADD COLUMN syncStatus TEXT DEFAULT 'pending_sync';
    ALTER TABLE notes ADD COLUMN lastSyncedAt TEXT;
    ALTER TABLE notes ADD COLUMN serverVersion INTEGER DEFAULT 0;
    ALTER TABLE notes ADD COLUMN localVersion INTEGER DEFAULT 1;

    -- Add sync columns to events
    ALTER TABLE events ADD COLUMN syncStatus TEXT DEFAULT 'pending_sync';
    ALTER TABLE events ADD COLUMN lastSyncedAt TEXT;
    ALTER TABLE events ADD COLUMN serverVersion INTEGER DEFAULT 0;
    ALTER TABLE events ADD COLUMN localVersion INTEGER DEFAULT 1;

    -- Add sync columns to decks
    ALTER TABLE decks ADD COLUMN syncStatus TEXT DEFAULT 'pending_sync';
    ALTER TABLE decks ADD COLUMN lastSyncedAt TEXT;
    ALTER TABLE decks ADD COLUMN serverVersion INTEGER DEFAULT 0;
    ALTER TABLE decks ADD COLUMN localVersion INTEGER DEFAULT 1;

    -- Add sync columns to cards
    ALTER TABLE cards ADD COLUMN syncStatus TEXT DEFAULT 'pending_sync';
    ALTER TABLE cards ADD COLUMN lastSyncedAt TEXT;
    ALTER TABLE cards ADD COLUMN serverVersion INTEGER DEFAULT 0;
    ALTER TABLE cards ADD COLUMN localVersion INTEGER DEFAULT 1;

    -- Add sync columns to news_topics
    ALTER TABLE news_topics ADD COLUMN syncStatus TEXT DEFAULT 'pending_sync';
    ALTER TABLE news_topics ADD COLUMN lastSyncedAt TEXT;
    ALTER TABLE news_topics ADD COLUMN serverVersion INTEGER DEFAULT 0;
    ALTER TABLE news_topics ADD COLUMN localVersion INTEGER DEFAULT 1;

    -- Add sync columns to task_dependencies
    ALTER TABLE task_dependencies ADD COLUMN syncStatus TEXT DEFAULT 'pending_sync';
    ALTER TABLE task_dependencies ADD COLUMN lastSyncedAt TEXT;
    ALTER TABLE task_dependencies ADD COLUMN serverVersion INTEGER DEFAULT 0;
    ALTER TABLE task_dependencies ADD COLUMN localVersion INTEGER DEFAULT 1;

    -- Indexes for sync operations
    CREATE INDEX IF NOT EXISTS idx_pending_changes_entityType ON pending_changes(entityType);
    CREATE INDEX IF NOT EXISTS idx_pending_changes_createdAt ON pending_changes(createdAt);
    CREATE INDEX IF NOT EXISTS idx_sync_conflicts_entityType ON sync_conflicts(entityType);
    CREATE INDEX IF NOT EXISTS idx_sync_conflicts_resolved ON sync_conflicts(resolved);
    CREATE INDEX IF NOT EXISTS idx_generated_news_topic ON generated_news(topic);
    CREATE INDEX IF NOT EXISTS idx_generated_news_generatedAt ON generated_news(generatedAt);
    CREATE INDEX IF NOT EXISTS idx_generated_news_isRead ON generated_news(isRead);
  `,

  // Version 9: Add taskId to notes for note-task tagging
  9: `
    -- Add taskId column to notes table (nullable, foreign key to tasks)
    ALTER TABLE notes ADD COLUMN taskId TEXT REFERENCES tasks(id) ON DELETE SET NULL;

    -- Index for fast lookup of notes by task
    CREATE INDEX IF NOT EXISTS idx_notes_taskId ON notes(taskId);
  `,

  // Version 10: Add archive functionality for tasks and goals
  10: `
    -- Add archive columns to tasks
    ALTER TABLE tasks ADD COLUMN isArchived INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE tasks ADD COLUMN archivedAt TEXT;

    -- Add archive columns to goals
    ALTER TABLE goals ADD COLUMN isArchived INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE goals ADD COLUMN archivedAt TEXT;

    -- Indexes for filtering archived items
    CREATE INDEX IF NOT EXISTS idx_tasks_isArchived ON tasks(isArchived);
    CREATE INDEX IF NOT EXISTS idx_goals_isArchived ON goals(isArchived);
  `,

  // Version 11: Fix for databases stuck at version 10 without isArchived columns
  // This migration uses special markers that the migration runner will process
  // to handle ALTER TABLE failures gracefully (column may already exist)
  11: `
    -- __SAFE_ALTER__ tasks ADD COLUMN isArchived INTEGER NOT NULL DEFAULT 0;
    -- __SAFE_ALTER__ tasks ADD COLUMN archivedAt TEXT;
    -- __SAFE_ALTER__ goals ADD COLUMN isArchived INTEGER NOT NULL DEFAULT 0;
    -- __SAFE_ALTER__ goals ADD COLUMN archivedAt TEXT;
    CREATE INDEX IF NOT EXISTS idx_tasks_isArchived ON tasks(isArchived);
    CREATE INDEX IF NOT EXISTS idx_goals_isArchived ON goals(isArchived);
  `,

  // Version 12: Add archive functionality for notes
  // Notes preserve their sectionId and taskId when archived so we can show
  // what they were linked to before being archived
  12: `
    ALTER TABLE notes ADD COLUMN isArchived INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE notes ADD COLUMN archivedAt TEXT;
    CREATE INDEX IF NOT EXISTS idx_notes_isArchived ON notes(isArchived);
  `,

  // Version 13: Daily Routines feature
  // Non-negotiable daily tasks with flexible scheduling and streak tracking
  13: `
    -- Daily routines table
    CREATE TABLE daily_routines (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT,
      sortIndex INTEGER NOT NULL DEFAULT 0,
      scheduleType TEXT NOT NULL DEFAULT 'anytime',
      specificTime TEXT,
      activeDays TEXT NOT NULL DEFAULT '[0,1,2,3,4,5,6]',
      durationMinutes INTEGER NOT NULL DEFAULT 15,
      isActive INTEGER NOT NULL DEFAULT 1,
      currentStreak INTEGER NOT NULL DEFAULT 0,
      longestStreak INTEGER NOT NULL DEFAULT 0,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    -- Daily routine completions table
    CREATE TABLE daily_routine_completions (
      id TEXT PRIMARY KEY,
      routineId TEXT NOT NULL REFERENCES daily_routines(id) ON DELETE CASCADE,
      completedDate TEXT NOT NULL,
      completedAt TEXT NOT NULL
    );

    -- Indexes
    CREATE INDEX idx_daily_routines_scheduleType ON daily_routines(scheduleType);
    CREATE INDEX idx_daily_routines_isActive ON daily_routines(isActive);
    CREATE INDEX idx_completions_routineId ON daily_routine_completions(routineId);
    CREATE INDEX idx_completions_date ON daily_routine_completions(completedDate);
    CREATE UNIQUE INDEX idx_completions_unique ON daily_routine_completions(routineId, completedDate);
  `,

  // Version 14: Scheduling Optimization (for Google OR-Tools CP-SAT integration)
  // Adds task scheduling attributes, locations, travel times, and scheduling rules
  14: `
    -- ==================== LOCATIONS ====================
    -- Physical locations where tasks can be performed
    CREATE TABLE locations (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      address TEXT,
      latitude REAL,
      longitude REAL,
      icon TEXT,
      color TEXT,
      isDefault INTEGER NOT NULL DEFAULT 0,
      sortIndex INTEGER NOT NULL DEFAULT 0,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    -- Insert default "Home" location
    INSERT INTO locations (id, name, icon, color, isDefault, sortIndex, createdAt, updatedAt)
    VALUES ('home', 'Home', 'home', '#4CAF50', 1, 0, datetime('now'), datetime('now'));

    -- Travel times between locations (for scheduling optimization)
    CREATE TABLE location_travel_times (
      id TEXT PRIMARY KEY,
      fromLocationId TEXT NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
      toLocationId TEXT NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
      travelMinutes INTEGER NOT NULL,
      travelMode TEXT NOT NULL DEFAULT 'driving',
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL,
      UNIQUE(fromLocationId, toLocationId, travelMode)
    );

    -- ==================== CUSTOM TASK TYPES ====================
    -- User-defined task types beyond the built-in ones
    CREATE TABLE custom_task_types (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      icon TEXT,
      color TEXT,
      defaultDurationMinutes INTEGER NOT NULL DEFAULT 30,
      defaultEnergyLevel TEXT,
      defaultTimeOfDay TEXT NOT NULL DEFAULT 'any',
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    -- ==================== SCHEDULING RULES ====================
    -- User-defined constraints for the optimizer
    CREATE TABLE scheduling_rules (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT,
      ruleType TEXT NOT NULL,
      isActive INTEGER NOT NULL DEFAULT 1,
      priority INTEGER NOT NULL DEFAULT 5,
      config TEXT NOT NULL,
      sortIndex INTEGER NOT NULL DEFAULT 0,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    -- ==================== TASK SEQUENCES ====================
    -- Explicit task-to-task ordering (e.g., "moisturizer after shower")
    CREATE TABLE task_sequences (
      id TEXT PRIMARY KEY,
      predecessorTaskId TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
      successorTaskId TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
      gapMinutes INTEGER,
      mustBeConsecutive INTEGER NOT NULL DEFAULT 0,
      createdAt TEXT NOT NULL,
      UNIQUE(predecessorTaskId, successorTaskId)
    );

    -- ==================== NEW TASK COLUMNS ====================
    -- Add scheduling optimization attributes to tasks
    ALTER TABLE tasks ADD COLUMN taskType TEXT NOT NULL DEFAULT 'general';
    ALTER TABLE tasks ADD COLUMN customTypeName TEXT;
    ALTER TABLE tasks ADD COLUMN locationId TEXT REFERENCES locations(id) ON DELETE SET NULL;
    ALTER TABLE tasks ADD COLUMN frequencyType TEXT NOT NULL DEFAULT 'once';
    ALTER TABLE tasks ADD COLUMN frequencyCount INTEGER NOT NULL DEFAULT 1;
    ALTER TABLE tasks ADD COLUMN frequencyDays TEXT;
    ALTER TABLE tasks ADD COLUMN timeOfDayPreference TEXT NOT NULL DEFAULT 'any';
    ALTER TABLE tasks ADD COLUMN isFlexible INTEGER NOT NULL DEFAULT 1;
    ALTER TABLE tasks ADD COLUMN mustStartAfter TEXT;
    ALTER TABLE tasks ADD COLUMN mustEndBefore TEXT;
    ALTER TABLE tasks ADD COLUMN canBeSplit INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE tasks ADD COLUMN minSessionMinutes INTEGER;

    -- ==================== INDEXES ====================
    CREATE INDEX idx_locations_isDefault ON locations(isDefault);
    CREATE INDEX idx_travel_fromLocation ON location_travel_times(fromLocationId);
    CREATE INDEX idx_travel_toLocation ON location_travel_times(toLocationId);
    CREATE INDEX idx_rules_ruleType ON scheduling_rules(ruleType);
    CREATE INDEX idx_rules_isActive ON scheduling_rules(isActive);
    CREATE INDEX idx_sequences_predecessor ON task_sequences(predecessorTaskId);
    CREATE INDEX idx_sequences_successor ON task_sequences(successorTaskId);
    CREATE INDEX idx_tasks_taskType ON tasks(taskType);
    CREATE INDEX idx_tasks_locationId ON tasks(locationId);
    CREATE INDEX idx_tasks_frequencyType ON tasks(frequencyType);
    CREATE INDEX idx_tasks_isFlexible ON tasks(isFlexible);

    -- Insert some default scheduling rules as examples
    INSERT INTO scheduling_rules (id, name, description, ruleType, isActive, priority, config, sortIndex, createdAt, updatedAt)
    VALUES
      ('rule-deep-work-morning', 'Deep Work in Morning', 'Schedule deep work tasks in the morning when energy is highest', 'time_block', 1, 8, '{"type":"time_block","taskTypes":["deep_work"],"startTime":"08:00","endTime":"12:00","days":[1,2,3,4,5]}', 0, datetime('now'), datetime('now')),
      ('rule-exercise-before-work', 'Exercise Before Deep Work', 'Exercise should be done before deep work sessions', 'sequence', 1, 7, '{"type":"sequence","sourceTaskType":"exercise","targetTaskType":"deep_work","operator":"before","gapMinutes":30}', 1, datetime('now'), datetime('now')),
      ('rule-max-deep-work', 'Max Deep Work Duration', 'Limit deep work sessions to 90 minutes with breaks', 'max_duration', 1, 6, '{"type":"max_duration","taskType":"deep_work","maxMinutes":90,"requireBreakMinutes":15}', 2, datetime('now'), datetime('now'));
  `,

  // Version 15: Add scheduling optimization fields to daily_routines
  15: `
    -- Add task type and location to daily routines for calendar optimization
    ALTER TABLE daily_routines ADD COLUMN taskType TEXT NOT NULL DEFAULT 'general';
    ALTER TABLE daily_routines ADD COLUMN locationId TEXT REFERENCES locations(id) ON DELETE SET NULL;

    -- Index for efficient queries
    CREATE INDEX idx_daily_routines_taskType ON daily_routines(taskType);
    CREATE INDEX idx_daily_routines_locationId ON daily_routines(locationId);
  `,

  // Version 16: Exercise/Training Scheduling System
  // Training activities, weekly targets, class schedules, venue hours, and workout logs
  16: `
    -- ==================== TRAINING ACTIVITIES ====================
    -- Workout types (Boxing, Running, Gym, etc.)
    CREATE TABLE training_activities (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      icon TEXT,
      color TEXT,
      defaultDurationMinutes INTEGER NOT NULL DEFAULT 60,
      defaultLocationId TEXT REFERENCES locations(id) ON DELETE SET NULL,
      requiresClass INTEGER NOT NULL DEFAULT 0,
      intensityLevel INTEGER NOT NULL DEFAULT 3,
      muscleGroups TEXT,
      isActive INTEGER NOT NULL DEFAULT 1,
      sortIndex INTEGER NOT NULL DEFAULT 0,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    -- ==================== WEEKLY TRAINING TARGETS ====================
    -- Per-activity goals (e.g., 3x boxing per week)
    CREATE TABLE weekly_training_targets (
      id TEXT PRIMARY KEY,
      activityId TEXT NOT NULL REFERENCES training_activities(id) ON DELETE CASCADE,
      targetCount INTEGER NOT NULL DEFAULT 1,
      minDurationMinutes INTEGER,
      preferredDays TEXT,
      preferredTimeOfDay TEXT NOT NULL DEFAULT 'any',
      isActive INTEGER NOT NULL DEFAULT 1,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL,
      UNIQUE(activityId)
    );

    -- ==================== CLASS SCHEDULES ====================
    -- Fixed class times at venues (e.g., Boxing at 6pm Monday)
    CREATE TABLE class_schedules (
      id TEXT PRIMARY KEY,
      activityId TEXT NOT NULL REFERENCES training_activities(id) ON DELETE CASCADE,
      locationId TEXT NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
      dayOfWeek INTEGER NOT NULL,
      startTime TEXT NOT NULL,
      endTime TEXT NOT NULL,
      className TEXT,
      instructor TEXT,
      isActive INTEGER NOT NULL DEFAULT 1,
      validFrom TEXT,
      validUntil TEXT,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    -- ==================== VENUE HOURS ====================
    -- Gym/venue operating hours
    CREATE TABLE venue_hours (
      id TEXT PRIMARY KEY,
      locationId TEXT NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
      dayOfWeek INTEGER NOT NULL,
      openTime TEXT,
      closeTime TEXT,
      isOpen INTEGER NOT NULL DEFAULT 1,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL,
      UNIQUE(locationId, dayOfWeek)
    );

    -- ==================== WORKOUT LOGS ====================
    -- Completed workout tracking for load/burnout prevention
    CREATE TABLE workout_logs (
      id TEXT PRIMARY KEY,
      activityId TEXT NOT NULL REFERENCES training_activities(id) ON DELETE CASCADE,
      completedAt TEXT NOT NULL,
      durationMinutes INTEGER NOT NULL,
      perceivedEffort INTEGER NOT NULL DEFAULT 5,
      notes TEXT,
      weekNumber INTEGER NOT NULL,
      yearNumber INTEGER NOT NULL,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    -- ==================== EXTEND LOCATIONS ====================
    -- Add venue-specific fields for exercise scheduling
    ALTER TABLE locations ADD COLUMN venueType TEXT;
    ALTER TABLE locations ADD COLUMN alwaysAvailable INTEGER NOT NULL DEFAULT 0;

    -- ==================== INDEXES ====================
    CREATE INDEX idx_training_activities_isActive ON training_activities(isActive);
    CREATE INDEX idx_weekly_targets_activityId ON weekly_training_targets(activityId);
    CREATE INDEX idx_class_schedules_activityId ON class_schedules(activityId);
    CREATE INDEX idx_class_schedules_locationId ON class_schedules(locationId);
    CREATE INDEX idx_class_schedules_dayOfWeek ON class_schedules(dayOfWeek);
    CREATE INDEX idx_venue_hours_locationId ON venue_hours(locationId);
    CREATE INDEX idx_workout_logs_activityId ON workout_logs(activityId);
    CREATE INDEX idx_workout_logs_completedAt ON workout_logs(completedAt);
    CREATE INDEX idx_workout_logs_weekYear ON workout_logs(yearNumber, weekNumber);

    -- ==================== SEED DEFAULT ACTIVITIES ====================
    -- Insert common training activities
    INSERT INTO training_activities (id, name, icon, color, defaultDurationMinutes, requiresClass, intensityLevel, muscleGroups, isActive, sortIndex, createdAt, updatedAt)
    VALUES
      ('activity-boxing', 'Boxing', 'hand-rock-o', '#E74C3C', 60, 1, 4, '["cardio","arms","core"]', 1, 0, datetime('now'), datetime('now')),
      ('activity-gym', 'Gym', 'heartbeat', '#3498DB', 60, 0, 4, '["full_body"]', 1, 1, datetime('now'), datetime('now')),
      ('activity-running', 'Running', 'road', '#2ECC71', 45, 0, 3, '["cardio","legs"]', 1, 2, datetime('now'), datetime('now')),
      ('activity-mobility', 'Mobility', 'child', '#9B59B6', 30, 0, 2, '["full_body"]', 1, 3, datetime('now'), datetime('now'));
  `,

  // Version 17: Add parentActivityId for sub-activities (e.g., "Upper Body" under "Gym")
  17: `
    -- Add parentActivityId column for hierarchical activities
    ALTER TABLE training_activities ADD COLUMN parentActivityId TEXT REFERENCES training_activities(id) ON DELETE CASCADE;

    -- Create index for faster parent lookups
    CREATE INDEX idx_training_activities_parentId ON training_activities(parentActivityId);

    -- Add some example sub-activities for Gym
    INSERT INTO training_activities (id, parentActivityId, name, icon, color, defaultDurationMinutes, requiresClass, intensityLevel, muscleGroups, isActive, sortIndex, createdAt, updatedAt)
    VALUES
      ('activity-gym-upper', 'activity-gym', 'Upper Body', NULL, NULL, 60, 0, 4, '["chest","shoulders","arms","back"]', 1, 0, datetime('now'), datetime('now')),
      ('activity-gym-lower', 'activity-gym', 'Lower Body', NULL, NULL, 60, 0, 4, '["legs","core"]', 1, 1, datetime('now'), datetime('now')),
      ('activity-gym-push', 'activity-gym', 'Push Day', NULL, NULL, 60, 0, 4, '["chest","shoulders","arms"]', 1, 2, datetime('now'), datetime('now')),
      ('activity-gym-pull', 'activity-gym', 'Pull Day', NULL, NULL, 60, 0, 4, '["back","arms"]', 1, 3, datetime('now'), datetime('now')),
      ('activity-running-intervals', 'activity-running', 'Intervals', NULL, NULL, 30, 0, 5, '["cardio","legs"]', 1, 0, datetime('now'), datetime('now')),
      ('activity-running-long', 'activity-running', 'Long Run', NULL, NULL, 90, 0, 3, '["cardio","legs"]', 1, 1, datetime('now'), datetime('now'));
  `,

  // Version 18: Fix for databases where migration 17 didn't run properly
  // Uses __SAFE_ALTER__ to add column only if it doesn't exist
  18: `
    -- __SAFE_ALTER__ training_activities ADD COLUMN parentActivityId TEXT REFERENCES training_activities(id) ON DELETE CASCADE;

    -- Create index if it doesn't exist
    CREATE INDEX IF NOT EXISTS idx_training_activities_parentId ON training_activities(parentActivityId);
  `,

  // Version 19: Add notes field to training activities for workout details
  19: `
    -- __SAFE_ALTER__ training_activities ADD COLUMN notes TEXT;
  `,

  // Version 20: Workout Exercises - exercise templates within workout types
  // Stores individual exercises with sets, reps, weights, duration, intensity, notes
  20: `
    -- Workout exercises table (exercise records within workout types)
    CREATE TABLE workout_exercises (
      id TEXT PRIMARY KEY,
      activityId TEXT NOT NULL REFERENCES training_activities(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      sortIndex INTEGER NOT NULL DEFAULT 0,
      sets INTEGER,
      reps INTEGER,
      weight REAL,
      weightUnit TEXT,
      durationSeconds INTEGER,
      restSeconds INTEGER,
      intensity INTEGER,
      notes TEXT,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    -- Indexes for fast lookups
    CREATE INDEX idx_workout_exercises_activityId ON workout_exercises(activityId);
    CREATE INDEX idx_workout_exercises_sortIndex ON workout_exercises(sortIndex);
  `,

  // Version 21: Exercise Tab Redesign
  // New Sports & SessionTypes model with FLEX/FIXED_OPTIONS scheduling modes
  // ExerciseGoals for weekly frequency targets
  // SessionLogs for detailed workout tracking
  21: `
    -- ==================== SPORTS ====================
    -- Top-level activity categories (Gym, Running, Boxing, etc.)
    CREATE TABLE sports (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      icon TEXT,
      color TEXT,
      sortIndex INTEGER NOT NULL DEFAULT 0,
      isActive INTEGER NOT NULL DEFAULT 1,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    -- ==================== SESSION TYPES ====================
    -- Specific workout types within a sport (Upper Body, Easy Run, etc.)
    CREATE TABLE session_types (
      id TEXT PRIMARY KEY,
      sportId TEXT NOT NULL REFERENCES sports(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      schedulingMode TEXT NOT NULL DEFAULT 'FLEX',
      defaultDurationMinutes INTEGER NOT NULL DEFAULT 60,
      defaultLocationId TEXT REFERENCES locations(id) ON DELETE SET NULL,
      intensityLevel INTEGER NOT NULL DEFAULT 3,
      muscleGroups TEXT,
      icon TEXT,
      color TEXT,
      sortIndex INTEGER NOT NULL DEFAULT 0,
      isActive INTEGER NOT NULL DEFAULT 1,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    -- ==================== EXERCISE GOALS ====================
    -- Weekly frequency goals for session types
    CREATE TABLE exercise_goals (
      id TEXT PRIMARY KEY,
      sessionTypeId TEXT NOT NULL REFERENCES session_types(id) ON DELETE CASCADE,
      weeklyFrequency INTEGER NOT NULL DEFAULT 1,
      preferredDays TEXT,
      preferredTimeOfDay TEXT NOT NULL DEFAULT 'any',
      minDurationMinutes INTEGER,
      maxDurationMinutes INTEGER,
      isActive INTEGER NOT NULL DEFAULT 1,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL,
      UNIQUE(sessionTypeId)
    );

    -- ==================== SESSION LOGS ====================
    -- Detailed workout tracking with exercise results
    CREATE TABLE session_logs (
      id TEXT PRIMARY KEY,
      sessionTypeId TEXT NOT NULL REFERENCES session_types(id) ON DELETE CASCADE,
      taskId TEXT REFERENCES tasks(id) ON DELETE SET NULL,
      completedAt TEXT NOT NULL,
      durationMinutes INTEGER NOT NULL,
      perceivedEffort INTEGER NOT NULL DEFAULT 5,
      notes TEXT,
      exerciseResults TEXT,
      weekNumber INTEGER NOT NULL,
      yearNumber INTEGER NOT NULL,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    -- ==================== EXTEND TASKS TABLE ====================
    -- Add sessionTypeId for linking exercise tasks to session types
    ALTER TABLE tasks ADD COLUMN sessionTypeId TEXT REFERENCES session_types(id) ON DELETE SET NULL;

    -- ==================== INDEXES ====================
    CREATE INDEX idx_sports_isActive ON sports(isActive);
    CREATE INDEX idx_sports_sortIndex ON sports(sortIndex);
    CREATE INDEX idx_session_types_sportId ON session_types(sportId);
    CREATE INDEX idx_session_types_isActive ON session_types(isActive);
    CREATE INDEX idx_session_types_schedulingMode ON session_types(schedulingMode);
    CREATE INDEX idx_exercise_goals_sessionTypeId ON exercise_goals(sessionTypeId);
    CREATE INDEX idx_exercise_goals_isActive ON exercise_goals(isActive);
    CREATE INDEX idx_session_logs_sessionTypeId ON session_logs(sessionTypeId);
    CREATE INDEX idx_session_logs_taskId ON session_logs(taskId);
    CREATE INDEX idx_session_logs_completedAt ON session_logs(completedAt);
    CREATE INDEX idx_session_logs_weekYear ON session_logs(yearNumber, weekNumber);
    CREATE INDEX idx_tasks_sessionTypeId ON tasks(sessionTypeId);

    -- ==================== MIGRATE EXISTING DATA ====================
    -- Copy parent training_activities to sports
    INSERT INTO sports (id, name, icon, color, sortIndex, isActive, createdAt, updatedAt)
    SELECT id, name, icon, color, sortIndex, isActive, createdAt, updatedAt
    FROM training_activities
    WHERE parentActivityId IS NULL;

    -- Copy child training_activities to session_types
    INSERT INTO session_types (id, sportId, name, schedulingMode, defaultDurationMinutes, defaultLocationId, intensityLevel, muscleGroups, icon, color, sortIndex, isActive, createdAt, updatedAt)
    SELECT
      id,
      parentActivityId,
      name,
      CASE WHEN requiresClass = 1 THEN 'FIXED_OPTIONS' ELSE 'FLEX' END,
      defaultDurationMinutes,
      defaultLocationId,
      intensityLevel,
      muscleGroups,
      icon,
      color,
      sortIndex,
      isActive,
      createdAt,
      updatedAt
    FROM training_activities
    WHERE parentActivityId IS NOT NULL;

    -- For parent activities without children, create a "General" session type
    INSERT INTO session_types (id, sportId, name, schedulingMode, defaultDurationMinutes, defaultLocationId, intensityLevel, muscleGroups, icon, color, sortIndex, isActive, createdAt, updatedAt)
    SELECT
      id || '-general',
      id,
      'General',
      CASE WHEN requiresClass = 1 THEN 'FIXED_OPTIONS' ELSE 'FLEX' END,
      defaultDurationMinutes,
      defaultLocationId,
      intensityLevel,
      muscleGroups,
      NULL,
      NULL,
      0,
      isActive,
      createdAt,
      updatedAt
    FROM training_activities
    WHERE parentActivityId IS NULL
    AND NOT EXISTS (SELECT 1 FROM training_activities child WHERE child.parentActivityId = training_activities.id);

    -- Migrate weekly_training_targets to exercise_goals
    -- Note: Old targets were per-activity (parent), new goals are per-session-type
    -- We migrate them to the first session type of each sport for now
    INSERT OR IGNORE INTO exercise_goals (id, sessionTypeId, weeklyFrequency, preferredDays, preferredTimeOfDay, minDurationMinutes, maxDurationMinutes, isActive, createdAt, updatedAt)
    SELECT
      'goal-' || wtt.id,
      (SELECT st.id FROM session_types st WHERE st.sportId = wtt.activityId ORDER BY st.sortIndex LIMIT 1),
      wtt.targetCount,
      wtt.preferredDays,
      wtt.preferredTimeOfDay,
      wtt.minDurationMinutes,
      NULL,
      wtt.isActive,
      wtt.createdAt,
      wtt.updatedAt
    FROM weekly_training_targets wtt
    WHERE EXISTS (SELECT 1 FROM session_types st WHERE st.sportId = wtt.activityId);

    -- Migrate workout_logs to session_logs
    INSERT INTO session_logs (id, sessionTypeId, taskId, completedAt, durationMinutes, perceivedEffort, notes, exerciseResults, weekNumber, yearNumber, createdAt, updatedAt)
    SELECT
      'session-' || wl.id,
      COALESCE(
        (SELECT st.id FROM session_types st WHERE st.id = wl.activityId),
        (SELECT st.id FROM session_types st WHERE st.sportId = wl.activityId ORDER BY st.sortIndex LIMIT 1)
      ),
      NULL,
      wl.completedAt,
      wl.durationMinutes,
      wl.perceivedEffort,
      wl.notes,
      NULL,
      wl.weekNumber,
      wl.yearNumber,
      wl.createdAt,
      wl.updatedAt
    FROM workout_logs wl
    WHERE EXISTS (
      SELECT 1 FROM session_types st
      WHERE st.id = wl.activityId OR st.sportId = wl.activityId
    );

    -- Update class_schedules to reference session_types instead of training_activities
    -- First, add a new column, then migrate data
    ALTER TABLE class_schedules ADD COLUMN sessionTypeId TEXT REFERENCES session_types(id) ON DELETE CASCADE;

    UPDATE class_schedules
    SET sessionTypeId = COALESCE(
      (SELECT st.id FROM session_types st WHERE st.id = class_schedules.activityId),
      (SELECT st.id FROM session_types st WHERE st.sportId = class_schedules.activityId ORDER BY st.sortIndex LIMIT 1)
    );

    -- Update workout_exercises to reference session_types
    ALTER TABLE workout_exercises ADD COLUMN sessionTypeId TEXT REFERENCES session_types(id) ON DELETE CASCADE;

    UPDATE workout_exercises
    SET sessionTypeId = COALESCE(
      (SELECT st.id FROM session_types st WHERE st.id = workout_exercises.activityId),
      (SELECT st.id FROM session_types st WHERE st.sportId = workout_exercises.activityId ORDER BY st.sortIndex LIMIT 1)
    );

    CREATE INDEX IF NOT EXISTS idx_class_schedules_sessionTypeId ON class_schedules(sessionTypeId);
    CREATE INDEX IF NOT EXISTS idx_workout_exercises_sessionTypeId ON workout_exercises(sessionTypeId);
  `,

  // Version 22: Sport-Level Goals with Session Type Minimums
  // - Add weeklyGoal to sports (sport-level goal like "Gym 4x/week")
  // - Add preferredTimeOfDay to sports for scheduling hints
  // - Rename exercise_goals.weeklyFrequency to minPerWeek conceptually (same column)
  // - Migrate existing data: sum session type goals → sport weeklyGoal
  22: `
    -- Add weeklyGoal and preferredTimeOfDay columns to sports table
    ALTER TABLE sports ADD COLUMN weeklyGoal INTEGER DEFAULT NULL;
    ALTER TABLE sports ADD COLUMN preferredTimeOfDay TEXT NOT NULL DEFAULT 'any';

    -- Migrate existing data: calculate sport weeklyGoal from sum of session type goals
    -- For each sport, set weeklyGoal = sum of active exercise goals for its session types
    UPDATE sports
    SET weeklyGoal = (
      SELECT COALESCE(SUM(eg.weeklyFrequency), NULL)
      FROM exercise_goals eg
      JOIN session_types st ON eg.sessionTypeId = st.id
      WHERE st.sportId = sports.id AND eg.isActive = 1
    )
    WHERE EXISTS (
      SELECT 1 FROM exercise_goals eg
      JOIN session_types st ON eg.sessionTypeId = st.id
      WHERE st.sportId = sports.id AND eg.isActive = 1
    );

    -- Create index for efficient goal lookups
    CREATE INDEX IF NOT EXISTS idx_sports_weeklyGoal ON sports(weeklyGoal);
  `,
};
