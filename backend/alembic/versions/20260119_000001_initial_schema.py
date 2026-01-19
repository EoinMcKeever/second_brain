"""Initial schema

Revision ID: 001
Revises:
Create Date: 2026-01-19

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = '001'
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Sections
    op.create_table(
        'sections',
        sa.Column('id', sa.String(36), primary_key=True),
        sa.Column('name', sa.String(255), nullable=False),
        sa.Column('icon', sa.String(50), nullable=True),
        sa.Column('color', sa.String(20), nullable=True),
        sa.Column('order_index', sa.Integer, default=0),
        sa.Column('is_system', sa.Boolean, default=False),
        sa.Column('system_key', sa.String(50), nullable=True),
        sa.Column('created_at', sa.DateTime, nullable=False),
        sa.Column('updated_at', sa.DateTime, nullable=False),
    )

    # Goals
    op.create_table(
        'goals',
        sa.Column('id', sa.String(36), primary_key=True),
        sa.Column('section_id', sa.String(36), sa.ForeignKey('sections.id', ondelete='CASCADE'), nullable=False),
        sa.Column('title', sa.String(255), nullable=False),
        sa.Column('description', sa.Text, nullable=True),
        sa.Column('target_date', sa.DateTime, nullable=True),
        sa.Column('status', sa.String(20), default='active'),
        sa.Column('is_archived', sa.Boolean, default=False),
        sa.Column('archived_at', sa.DateTime, nullable=True),
        sa.Column('created_at', sa.DateTime, nullable=False),
        sa.Column('updated_at', sa.DateTime, nullable=False),
    )
    op.create_index('idx_goals_section_id', 'goals', ['section_id'])

    # Locations (created before tasks for FK)
    op.create_table(
        'locations',
        sa.Column('id', sa.String(36), primary_key=True),
        sa.Column('name', sa.String(255), nullable=False),
        sa.Column('address', sa.String(500), nullable=True),
        sa.Column('latitude', sa.Float, nullable=True),
        sa.Column('longitude', sa.Float, nullable=True),
        sa.Column('icon', sa.String(50), nullable=True),
        sa.Column('color', sa.String(20), nullable=True),
        sa.Column('is_default', sa.Boolean, default=False),
        sa.Column('sort_index', sa.Integer, default=0),
        sa.Column('venue_type', sa.String(20), nullable=True),
        sa.Column('always_available', sa.Boolean, default=False),
        sa.Column('created_at', sa.DateTime, nullable=False),
        sa.Column('updated_at', sa.DateTime, nullable=False),
    )

    # Sports (created before session_types for FK)
    op.create_table(
        'sports',
        sa.Column('id', sa.String(36), primary_key=True),
        sa.Column('name', sa.String(255), nullable=False),
        sa.Column('icon', sa.String(50), nullable=True),
        sa.Column('color', sa.String(20), nullable=True),
        sa.Column('sort_index', sa.Integer, default=0),
        sa.Column('is_active', sa.Boolean, default=True),
        sa.Column('weekly_goal', sa.Integer, nullable=True),
        sa.Column('preferred_time_of_day', sa.String(20), default='any'),
        sa.Column('created_at', sa.DateTime, nullable=False),
        sa.Column('updated_at', sa.DateTime, nullable=False),
    )

    # Session Types
    op.create_table(
        'session_types',
        sa.Column('id', sa.String(36), primary_key=True),
        sa.Column('sport_id', sa.String(36), sa.ForeignKey('sports.id', ondelete='CASCADE'), nullable=False),
        sa.Column('name', sa.String(255), nullable=False),
        sa.Column('scheduling_mode', sa.String(20), default='FLEX'),
        sa.Column('default_duration_minutes', sa.Integer, default=60),
        sa.Column('default_location_id', sa.String(36), sa.ForeignKey('locations.id', ondelete='SET NULL'), nullable=True),
        sa.Column('intensity_level', sa.Integer, default=3),
        sa.Column('muscle_groups', sa.JSON, nullable=True),
        sa.Column('icon', sa.String(50), nullable=True),
        sa.Column('color', sa.String(20), nullable=True),
        sa.Column('sort_index', sa.Integer, default=0),
        sa.Column('is_active', sa.Boolean, default=True),
        sa.Column('created_at', sa.DateTime, nullable=False),
        sa.Column('updated_at', sa.DateTime, nullable=False),
    )
    op.create_index('idx_session_types_sport_id', 'session_types', ['sport_id'])

    # Tasks
    op.create_table(
        'tasks',
        sa.Column('id', sa.String(36), primary_key=True),
        sa.Column('section_id', sa.String(36), sa.ForeignKey('sections.id', ondelete='CASCADE'), nullable=False),
        sa.Column('goal_id', sa.String(36), sa.ForeignKey('goals.id', ondelete='SET NULL'), nullable=True),
        sa.Column('parent_task_id', sa.String(36), sa.ForeignKey('tasks.id', ondelete='CASCADE'), nullable=True),
        sa.Column('sort_index', sa.Integer, default=0),
        sa.Column('title', sa.String(255), nullable=False),
        sa.Column('description', sa.Text, nullable=True),
        sa.Column('status', sa.String(20), default='todo'),
        sa.Column('priority', sa.Integer, default=3),
        sa.Column('effort', sa.Integer, default=3),
        sa.Column('duration_minutes', sa.Integer, default=30),
        sa.Column('due_date', sa.DateTime, nullable=True),
        sa.Column('scheduled_start', sa.DateTime, nullable=True),
        sa.Column('scheduled_end', sa.DateTime, nullable=True),
        sa.Column('energy_level', sa.String(10), nullable=True),
        sa.Column('time_window_start', sa.String(5), nullable=True),
        sa.Column('time_window_end', sa.String(5), nullable=True),
        sa.Column('reminder_enabled', sa.Boolean, default=True),
        sa.Column('reminder_offset_minutes', sa.Integer, default=5),
        sa.Column('reminder_notification_id', sa.String(100), nullable=True),
        sa.Column('is_archived', sa.Boolean, default=False),
        sa.Column('archived_at', sa.DateTime, nullable=True),
        sa.Column('task_type', sa.String(30), default='general'),
        sa.Column('custom_type_name', sa.String(50), nullable=True),
        sa.Column('location_id', sa.String(36), sa.ForeignKey('locations.id', ondelete='SET NULL'), nullable=True),
        sa.Column('frequency_type', sa.String(20), default='once'),
        sa.Column('frequency_count', sa.Integer, default=1),
        sa.Column('frequency_days', sa.String(50), nullable=True),
        sa.Column('time_of_day_preference', sa.String(20), default='any'),
        sa.Column('is_flexible', sa.Boolean, default=True),
        sa.Column('must_start_after', sa.String(5), nullable=True),
        sa.Column('must_end_before', sa.String(5), nullable=True),
        sa.Column('can_be_split', sa.Boolean, default=False),
        sa.Column('min_session_minutes', sa.Integer, nullable=True),
        sa.Column('session_type_id', sa.String(36), sa.ForeignKey('session_types.id', ondelete='SET NULL'), nullable=True),
        sa.Column('created_at', sa.DateTime, nullable=False),
        sa.Column('updated_at', sa.DateTime, nullable=False),
    )
    op.create_index('idx_tasks_section_id', 'tasks', ['section_id'])
    op.create_index('idx_tasks_goal_id', 'tasks', ['goal_id'])
    op.create_index('idx_tasks_due_date', 'tasks', ['due_date'])
    op.create_index('idx_tasks_status', 'tasks', ['status'])
    op.create_index('idx_tasks_location_id', 'tasks', ['location_id'])

    # Task Dependencies
    op.create_table(
        'task_dependencies',
        sa.Column('id', sa.String(36), primary_key=True),
        sa.Column('task_id', sa.String(36), sa.ForeignKey('tasks.id', ondelete='CASCADE'), nullable=False),
        sa.Column('depends_on_task_id', sa.String(36), sa.ForeignKey('tasks.id', ondelete='CASCADE'), nullable=False),
        sa.Column('created_at', sa.DateTime, nullable=False),
        sa.UniqueConstraint('task_id', 'depends_on_task_id', name='uq_task_dependency'),
    )
    op.create_index('idx_task_dep_task_id', 'task_dependencies', ['task_id'])
    op.create_index('idx_task_dep_depends_on', 'task_dependencies', ['depends_on_task_id'])

    # Notes
    op.create_table(
        'notes',
        sa.Column('id', sa.String(36), primary_key=True),
        sa.Column('section_id', sa.String(36), sa.ForeignKey('sections.id', ondelete='CASCADE'), nullable=False),
        sa.Column('task_id', sa.String(36), sa.ForeignKey('tasks.id', ondelete='SET NULL'), nullable=True),
        sa.Column('title', sa.String(255), nullable=False),
        sa.Column('content', sa.Text, nullable=False),
        sa.Column('is_archived', sa.Boolean, default=False),
        sa.Column('archived_at', sa.DateTime, nullable=True),
        sa.Column('created_at', sa.DateTime, nullable=False),
        sa.Column('updated_at', sa.DateTime, nullable=False),
    )
    op.create_index('idx_notes_section_id', 'notes', ['section_id'])

    # Events
    op.create_table(
        'events',
        sa.Column('id', sa.String(36), primary_key=True),
        sa.Column('section_id', sa.String(36), sa.ForeignKey('sections.id', ondelete='CASCADE'), nullable=False),
        sa.Column('title', sa.String(255), nullable=False),
        sa.Column('starts_at', sa.DateTime, nullable=False),
        sa.Column('ends_at', sa.DateTime, nullable=False),
        sa.Column('location', sa.Text, nullable=True),
        sa.Column('created_at', sa.DateTime, nullable=False),
        sa.Column('updated_at', sa.DateTime, nullable=False),
    )
    op.create_index('idx_events_section_id', 'events', ['section_id'])
    op.create_index('idx_events_starts_at', 'events', ['starts_at'])

    # Location Travel Times
    op.create_table(
        'location_travel_times',
        sa.Column('id', sa.String(36), primary_key=True),
        sa.Column('from_location_id', sa.String(36), sa.ForeignKey('locations.id', ondelete='CASCADE'), nullable=False),
        sa.Column('to_location_id', sa.String(36), sa.ForeignKey('locations.id', ondelete='CASCADE'), nullable=False),
        sa.Column('travel_minutes', sa.Integer, nullable=False),
        sa.Column('travel_mode', sa.String(20), default='driving'),
        sa.Column('created_at', sa.DateTime, nullable=False),
        sa.Column('updated_at', sa.DateTime, nullable=False),
        sa.UniqueConstraint('from_location_id', 'to_location_id', 'travel_mode', name='uq_travel_time'),
    )

    # Scheduling Rules
    op.create_table(
        'scheduling_rules',
        sa.Column('id', sa.String(36), primary_key=True),
        sa.Column('name', sa.String(255), nullable=False),
        sa.Column('description', sa.Text, nullable=True),
        sa.Column('rule_type', sa.String(30), nullable=False),
        sa.Column('is_active', sa.Boolean, default=True),
        sa.Column('priority', sa.Integer, default=5),
        sa.Column('config', sa.JSON, nullable=False),
        sa.Column('sort_index', sa.Integer, default=0),
        sa.Column('created_at', sa.DateTime, nullable=False),
        sa.Column('updated_at', sa.DateTime, nullable=False),
    )

    # Class Schedules
    op.create_table(
        'class_schedules',
        sa.Column('id', sa.String(36), primary_key=True),
        sa.Column('session_type_id', sa.String(36), sa.ForeignKey('session_types.id', ondelete='CASCADE'), nullable=False),
        sa.Column('location_id', sa.String(36), sa.ForeignKey('locations.id', ondelete='CASCADE'), nullable=False),
        sa.Column('day_of_week', sa.Integer, nullable=False),
        sa.Column('start_time', sa.String(5), nullable=False),
        sa.Column('end_time', sa.String(5), nullable=False),
        sa.Column('class_name', sa.String(255), nullable=True),
        sa.Column('instructor', sa.String(255), nullable=True),
        sa.Column('is_active', sa.Boolean, default=True),
        sa.Column('valid_from', sa.DateTime, nullable=True),
        sa.Column('valid_until', sa.DateTime, nullable=True),
        sa.Column('created_at', sa.DateTime, nullable=False),
        sa.Column('updated_at', sa.DateTime, nullable=False),
    )
    op.create_index('idx_class_schedules_session_type', 'class_schedules', ['session_type_id'])
    op.create_index('idx_class_schedules_day', 'class_schedules', ['day_of_week'])

    # Venue Hours
    op.create_table(
        'venue_hours',
        sa.Column('id', sa.String(36), primary_key=True),
        sa.Column('location_id', sa.String(36), sa.ForeignKey('locations.id', ondelete='CASCADE'), nullable=False),
        sa.Column('day_of_week', sa.Integer, nullable=False),
        sa.Column('open_time', sa.String(5), nullable=True),
        sa.Column('close_time', sa.String(5), nullable=True),
        sa.Column('is_open', sa.Boolean, default=True),
        sa.Column('created_at', sa.DateTime, nullable=False),
        sa.Column('updated_at', sa.DateTime, nullable=False),
        sa.UniqueConstraint('location_id', 'day_of_week', name='uq_venue_day'),
    )

    # Exercise Goals
    op.create_table(
        'exercise_goals',
        sa.Column('id', sa.String(36), primary_key=True),
        sa.Column('session_type_id', sa.String(36), sa.ForeignKey('session_types.id', ondelete='CASCADE'), nullable=False, unique=True),
        sa.Column('min_per_week', sa.Integer, default=1),
        sa.Column('preferred_days', sa.JSON, nullable=True),
        sa.Column('preferred_time_of_day', sa.String(20), default='any'),
        sa.Column('min_duration_minutes', sa.Integer, nullable=True),
        sa.Column('max_duration_minutes', sa.Integer, nullable=True),
        sa.Column('is_active', sa.Boolean, default=True),
        sa.Column('created_at', sa.DateTime, nullable=False),
        sa.Column('updated_at', sa.DateTime, nullable=False),
    )

    # Session Logs
    op.create_table(
        'session_logs',
        sa.Column('id', sa.String(36), primary_key=True),
        sa.Column('session_type_id', sa.String(36), sa.ForeignKey('session_types.id', ondelete='CASCADE'), nullable=False),
        sa.Column('task_id', sa.String(36), nullable=True),
        sa.Column('completed_at', sa.DateTime, nullable=False),
        sa.Column('duration_minutes', sa.Integer, nullable=False),
        sa.Column('perceived_effort', sa.Integer, default=5),
        sa.Column('notes', sa.Text, nullable=True),
        sa.Column('exercise_results', sa.JSON, nullable=True),
        sa.Column('week_number', sa.Integer, nullable=False),
        sa.Column('year_number', sa.Integer, nullable=False),
        sa.Column('created_at', sa.DateTime, nullable=False),
        sa.Column('updated_at', sa.DateTime, nullable=False),
    )
    op.create_index('idx_session_logs_session_type', 'session_logs', ['session_type_id'])
    op.create_index('idx_session_logs_completed', 'session_logs', ['completed_at'])

    # Solve Runs
    op.create_table(
        'solve_runs',
        sa.Column('id', sa.String(36), primary_key=True),
        sa.Column('scope', sa.String(20), nullable=False),
        sa.Column('status', sa.String(20), nullable=False),
        sa.Column('week_start', sa.DateTime, nullable=False),
        sa.Column('week_end', sa.DateTime, nullable=False),
        sa.Column('target_date', sa.DateTime, nullable=True),
        sa.Column('optimization_time_ms', sa.Integer, nullable=True),
        sa.Column('unscheduled_task_ids', sa.JSON, nullable=True),
        sa.Column('constraint_violations', sa.JSON, nullable=True),
        sa.Column('error_message', sa.Text, nullable=True),
        sa.Column('created_at', sa.DateTime, nullable=False),
    )
    op.create_index('idx_solve_runs_week', 'solve_runs', ['week_start'])

    # Schedule Blocks
    op.create_table(
        'schedule_blocks',
        sa.Column('id', sa.String(36), primary_key=True),
        sa.Column('solve_run_id', sa.String(36), sa.ForeignKey('solve_runs.id', ondelete='CASCADE'), nullable=False),
        sa.Column('task_id', sa.String(36), sa.ForeignKey('tasks.id', ondelete='SET NULL'), nullable=True),
        sa.Column('block_type', sa.String(20), nullable=False),
        sa.Column('scheduled_start', sa.DateTime, nullable=False),
        sa.Column('scheduled_end', sa.DateTime, nullable=False),
        sa.Column('location_id', sa.String(36), sa.ForeignKey('locations.id', ondelete='SET NULL'), nullable=True),
        sa.Column('is_locked', sa.Boolean, default=False),
        sa.Column('day_of_week', sa.Integer, nullable=False),
        sa.Column('slot_index', sa.Integer, nullable=False),
        sa.Column('meta', sa.JSON, nullable=True),
    )
    op.create_index('idx_schedule_blocks_solve_run', 'schedule_blocks', ['solve_run_id'])
    op.create_index('idx_schedule_blocks_task', 'schedule_blocks', ['task_id'])
    op.create_index('idx_schedule_blocks_start', 'schedule_blocks', ['scheduled_start'])

    # Dirty Flags
    op.create_table(
        'dirty_flags',
        sa.Column('id', sa.String(36), primary_key=True),
        sa.Column('week_start', sa.DateTime, nullable=False, unique=True),
        sa.Column('is_dirty', sa.Boolean, default=True),
        sa.Column('dirty_reason', sa.String(100), nullable=True),
        sa.Column('last_solve_at', sa.DateTime, nullable=True),
    )

    # User Settings
    op.create_table(
        'user_settings',
        sa.Column('id', sa.String(36), primary_key=True),
        sa.Column('sleep_weekday_start', sa.Time, nullable=False),
        sa.Column('sleep_weekday_end', sa.Time, nullable=False),
        sa.Column('sleep_weekend_start', sa.Time, nullable=False),
        sa.Column('sleep_weekend_end', sa.Time, nullable=False),
        sa.Column('morning_routine_minutes', sa.Integer, default=60),
        sa.Column('evening_routine_minutes', sa.Integer, default=60),
        sa.Column('max_outings_per_day', sa.Integer, default=2),
        sa.Column('travel_default_minutes', sa.Integer, default=15),
        sa.Column('max_deep_work_minutes_per_day', sa.Integer, default=240),
        sa.Column('emergency_active', sa.Boolean, default=False),
        sa.Column('emergency_started_at', sa.DateTime, nullable=True),
        sa.Column('stability_weight', sa.Integer, default=100),
        sa.Column('weights', sa.JSON, nullable=True),
        sa.Column('created_at', sa.DateTime, nullable=False),
        sa.Column('updated_at', sa.DateTime, nullable=False),
    )

    # Insert default section (Inbox) - SQLite compatible
    op.execute("""
        INSERT INTO sections (id, name, icon, color, order_index, is_system, system_key, created_at, updated_at)
        VALUES ('inbox', 'Inbox', 'inbox', '#6B8EC9', 0, 1, 'INBOX', datetime('now'), datetime('now'))
    """)

    # Insert default location (Home) - SQLite compatible
    op.execute("""
        INSERT INTO locations (id, name, icon, color, is_default, sort_index, always_available, created_at, updated_at)
        VALUES ('home', 'Home', 'home', '#4CAF50', 1, 0, 1, datetime('now'), datetime('now'))
    """)


def downgrade() -> None:
    op.drop_table('schedule_blocks')
    op.drop_table('solve_runs')
    op.drop_table('dirty_flags')
    op.drop_table('user_settings')
    op.drop_table('session_logs')
    op.drop_table('exercise_goals')
    op.drop_table('venue_hours')
    op.drop_table('class_schedules')
    op.drop_table('scheduling_rules')
    op.drop_table('location_travel_times')
    op.drop_table('events')
    op.drop_table('notes')
    op.drop_table('task_dependencies')
    op.drop_table('tasks')
    op.drop_table('session_types')
    op.drop_table('sports')
    op.drop_table('locations')
    op.drop_table('goals')
    op.drop_table('sections')
