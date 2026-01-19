"""Task schemas."""

from datetime import datetime
from typing import Optional, Literal

from pydantic import Field

from app.api.v1.schemas.base import BaseSchema, TimestampMixin


TaskStatus = Literal["todo", "done"]
EnergyLevel = Literal["low", "med", "high"]
TaskType = Literal[
    "general", "non_negotiable", "exercise", "deep_work", "shallow_work",
    "hobby", "social", "rest", "cleaning", "commute", "custom"
]
FrequencyType = Literal["once", "daily", "weekly", "custom"]
TimeOfDayPreference = Literal["any", "morning", "afternoon", "evening", "night"]


class TaskBase(BaseSchema):
    """Base task fields."""

    title: str = Field(..., min_length=1, max_length=255)
    description: Optional[str] = None
    status: TaskStatus = "todo"
    priority: int = Field(3, ge=1, le=5)
    effort: int = Field(3, ge=1, le=5)
    duration_minutes: int = Field(30, ge=1)
    due_date: Optional[datetime] = None
    energy_level: Optional[EnergyLevel] = None
    time_window_start: Optional[str] = None
    time_window_end: Optional[str] = None
    reminder_enabled: bool = True
    reminder_offset_minutes: int = 5

    # Scheduling optimization
    task_type: TaskType = "general"
    custom_type_name: Optional[str] = None
    frequency_type: FrequencyType = "once"
    frequency_count: int = 1
    frequency_days: Optional[str] = None
    time_of_day_preference: TimeOfDayPreference = "any"
    is_flexible: bool = True
    must_start_after: Optional[str] = None
    must_end_before: Optional[str] = None
    can_be_split: bool = False
    min_session_minutes: Optional[int] = None


class TaskCreate(TaskBase):
    """Schema for creating a task."""

    section_id: str
    goal_id: Optional[str] = None
    parent_task_id: Optional[str] = None
    location_id: Optional[str] = None
    session_type_id: Optional[str] = None
    sort_index: int = 0


class TaskUpdate(BaseSchema):
    """Schema for updating a task."""

    title: Optional[str] = Field(None, min_length=1, max_length=255)
    description: Optional[str] = None
    status: Optional[TaskStatus] = None
    priority: Optional[int] = Field(None, ge=1, le=5)
    effort: Optional[int] = Field(None, ge=1, le=5)
    duration_minutes: Optional[int] = Field(None, ge=1)
    due_date: Optional[datetime] = None
    scheduled_start: Optional[datetime] = None
    scheduled_end: Optional[datetime] = None
    energy_level: Optional[EnergyLevel] = None
    time_window_start: Optional[str] = None
    time_window_end: Optional[str] = None
    reminder_enabled: Optional[bool] = None
    reminder_offset_minutes: Optional[int] = None
    is_archived: Optional[bool] = None
    goal_id: Optional[str] = None
    location_id: Optional[str] = None
    session_type_id: Optional[str] = None
    sort_index: Optional[int] = None

    # Scheduling optimization
    task_type: Optional[TaskType] = None
    custom_type_name: Optional[str] = None
    frequency_type: Optional[FrequencyType] = None
    frequency_count: Optional[int] = None
    frequency_days: Optional[str] = None
    time_of_day_preference: Optional[TimeOfDayPreference] = None
    is_flexible: Optional[bool] = None
    must_start_after: Optional[str] = None
    must_end_before: Optional[str] = None
    can_be_split: Optional[bool] = None
    min_session_minutes: Optional[int] = None


class TaskResponse(TaskBase, TimestampMixin):
    """Schema for task response."""

    id: str
    section_id: str
    goal_id: Optional[str] = None
    parent_task_id: Optional[str] = None
    location_id: Optional[str] = None
    session_type_id: Optional[str] = None
    sort_index: int
    scheduled_start: Optional[datetime] = None
    scheduled_end: Optional[datetime] = None
    is_archived: bool
    archived_at: Optional[datetime] = None
