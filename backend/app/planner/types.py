"""Data types for the schedule optimizer."""

from dataclasses import dataclass, field
from datetime import datetime, time
from typing import Optional


@dataclass
class TaskSpec:
    """Specification for a task to be scheduled."""

    id: str
    title: str
    duration_slots: int  # Duration in 15-minute slots
    priority: int  # 1-5, higher is more important
    task_type: str  # general, deep_work, exercise, etc.
    deadline_slot: Optional[int] = None  # Slot index for deadline
    location_id: Optional[str] = None
    time_of_day_preference: str = "any"  # any, morning, afternoon, evening, night
    is_flexible: bool = True
    must_start_after_slot: Optional[int] = None  # Earliest slot
    must_end_before_slot: Optional[int] = None  # Latest slot
    can_be_split: bool = False
    min_session_slots: Optional[int] = None
    frequency_type: str = "once"
    frequency_count: int = 1
    is_non_negotiable: bool = False


@dataclass
class FixedEvent:
    """A fixed event that cannot be moved."""

    id: str
    title: str
    start_slot: int  # Slot index within the week
    end_slot: int
    day: int  # 0-6 (Mon-Sun)


@dataclass
class FlexFixedStartEvent:
    """An event with a fixed start time but flexible duration (e.g., classes)."""

    id: str
    session_type_id: str
    start_slot: int
    default_duration_slots: int
    day: int  # 0-6 (Mon-Sun)
    location_id: str


@dataclass
class PrevPlacement:
    """Previous placement for stability penalty in daily repairs."""

    task_id: str
    day: int
    slot_index: int


@dataclass
class SleepSchedule:
    """Sleep schedule configuration."""

    weekday_start: time  # e.g., 00:30
    weekday_end: time  # e.g., 08:30
    weekend_start: time
    weekend_end: time


@dataclass
class UserConstraints:
    """User-defined constraints for the optimizer."""

    sleep_schedule: SleepSchedule
    morning_routine_slots: int  # Number of 15-min slots
    evening_routine_slots: int
    max_outings_per_day: int = 2
    travel_default_slots: int = 1  # Default travel time in slots (15 min)
    max_deep_work_slots_per_day: int = 16  # 4 hours


@dataclass
class OptimizationWeights:
    """Weights for the optimization objective function."""

    w_unscheduled: int = 10000  # Penalty per unscheduled task
    w_deadline_late: int = 1000  # Penalty per slot late
    w_priority_bonus: int = 100  # Bonus per priority level
    w_outing_used: int = 50  # Cost per outing (location change)
    w_stability: int = 100  # Penalty for moving from previous placement
    w_preference_violation: int = 25  # Penalty for wrong time of day


@dataclass
class SolverResult:
    """Result from the optimizer."""

    status: str  # optimal, feasible, infeasible, error
    scheduled_tasks: list[dict] = field(default_factory=list)  # [{task_id, day, start_slot, end_slot, location_id}]
    travel_blocks: list[dict] = field(default_factory=list)  # [{day, start_slot, end_slot, from_loc, to_loc}]
    sleep_blocks: list[dict] = field(default_factory=list)  # [{day, start_slot, end_slot}]
    routine_blocks: list[dict] = field(default_factory=list)  # [{day, start_slot, end_slot, type}]
    unscheduled_task_ids: list[str] = field(default_factory=list)
    dropped_tasks: list[dict] = field(default_factory=list)  # [{task_id, reason}]
    late_tasks: list[dict] = field(default_factory=list)  # [{task_id, late_by_slots}]
    optimization_time_ms: int = 0
    objective_value: int = 0
