"""Schedule and planner schemas."""

from datetime import datetime
from typing import Any, Optional, Literal

from pydantic import Field

from app.api.v1.schemas.base import BaseSchema


SolveScope = Literal["week", "day", "remaining"]
SolveStatus = Literal["pending", "running", "optimal", "feasible", "infeasible", "error"]
BlockType = Literal["task", "travel", "sleep", "routine", "emergency"]


class ScheduleBlockResponse(BaseSchema):
    """Schema for schedule block response."""

    id: str
    solve_run_id: str
    task_id: Optional[str] = None
    block_type: BlockType
    scheduled_start: datetime
    scheduled_end: datetime
    location_id: Optional[str] = None
    is_locked: bool
    day_of_week: int
    slot_index: int
    meta: Optional[dict[str, Any]] = None


class ConstraintViolation(BaseSchema):
    """Schema for constraint violation."""

    rule_id: str
    rule_name: str
    severity: Literal["warning", "error"]
    message: str
    affected_task_ids: list[str]


class ScheduledItem(BaseSchema):
    """Schema for scheduled item (matches frontend interface)."""

    task_id: str
    routine_id: Optional[str] = None
    scheduled_start: datetime
    scheduled_end: datetime
    location_id: Optional[str] = None
    is_locked: bool


class ScheduleOptimizationResult(BaseSchema):
    """Schema for schedule optimization result (matches frontend interface)."""

    id: str
    generated_at: datetime
    start_date: datetime
    end_date: datetime
    status: SolveStatus
    scheduled_items: list[ScheduledItem]
    unscheduled_tasks: list[str]
    constraint_violations: list[ConstraintViolation]
    optimization_time_ms: int


class SolveRequest(BaseSchema):
    """Schema for solve request."""

    scope: SolveScope = "week"
    week_start: datetime
    target_date: Optional[datetime] = None  # For day-scoped solves


class SolveResponse(BaseSchema):
    """Schema for solve response."""

    run_id: str
    status: SolveStatus
    schedule_id: Optional[str] = None
    optimization_time_ms: Optional[int] = None
    error_message: Optional[str] = None


class DirtyWeekResponse(BaseSchema):
    """Schema for dirty week response."""

    week_start: datetime
    is_dirty: bool
    dirty_reason: Optional[str] = None
    last_solve_at: Optional[datetime] = None


# ==================== INLINE SOLVE (Optimize-Only Mode) ====================


class InlineTaskData(BaseSchema):
    """Task data for inline solve (sent from frontend)."""

    id: str
    title: str
    duration_minutes: int = 30
    priority: int = 3
    task_type: str = "general"
    due_date: Optional[datetime] = None
    location_id: Optional[str] = None
    time_of_day_preference: str = "any"
    is_flexible: bool = True
    must_start_after: Optional[str] = None  # HH:MM
    must_end_before: Optional[str] = None  # HH:MM
    can_be_split: bool = False
    min_session_minutes: Optional[int] = None
    frequency_type: str = "once"
    frequency_count: int = 1


class InlineEventData(BaseSchema):
    """Event data for inline solve."""

    id: str
    title: str
    starts_at: datetime
    ends_at: datetime


class InlineLocationData(BaseSchema):
    """Location data for inline solve."""

    id: str
    name: str
    is_default: bool = False


class InlineTravelTimeData(BaseSchema):
    """Travel time data for inline solve."""

    from_location_id: str
    to_location_id: str
    travel_minutes: int


class InlineUserSettings(BaseSchema):
    """User settings for inline solve."""

    # Sleep schedule (HH:MM format)
    sleep_weekday_start: str = "00:30"
    sleep_weekday_end: str = "08:30"
    sleep_weekend_start: str = "00:30"
    sleep_weekend_end: str = "08:30"
    # Routines
    morning_routine_minutes: int = 60
    evening_routine_minutes: int = 60
    # Constraints
    max_outings_per_day: int = 2
    travel_default_minutes: int = 15
    max_deep_work_minutes_per_day: int = 240
    # Optimization weights (optional)
    stability_weight: int = 100
    w_unscheduled: int = 10000
    w_deadline_late: int = 1000
    w_priority_bonus: int = 100
    w_outing_used: int = 50
    w_preference_violation: int = 25


class InlineSolveRequest(BaseSchema):
    """Request for stateless inline solve."""

    week_start: datetime
    tasks: list[InlineTaskData]
    events: list[InlineEventData] = Field(default_factory=list)
    locations: list[InlineLocationData] = Field(default_factory=list)
    travel_times: list[InlineTravelTimeData] = Field(default_factory=list)
    settings: InlineUserSettings = Field(default_factory=InlineUserSettings)


class InlineSolveResponse(BaseSchema):
    """Response for inline solve."""

    id: str
    generated_at: datetime
    status: SolveStatus
    scheduled_items: list[ScheduledItem]
    unscheduled_tasks: list[str]
    constraint_violations: list[ConstraintViolation]
    optimization_time_ms: int
