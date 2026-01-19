"""Planner module for OR-Tools CP-SAT schedule optimization."""

from app.planner.types import TaskSpec, FixedEvent, FlexFixedStartEvent, PrevPlacement
from app.planner.mapper import SolverMapper
from app.planner.inline_mapper import InlineSolverMapper
from app.planner.optimizer import ScheduleOptimizer
from app.planner.storage import ScheduleStorage
from app.planner.triggers import mark_dirty_for_task, mark_dirty_for_datetime, mark_all_dirty

__all__ = [
    "TaskSpec",
    "FixedEvent",
    "FlexFixedStartEvent",
    "PrevPlacement",
    "SolverMapper",
    "InlineSolverMapper",
    "ScheduleOptimizer",
    "ScheduleStorage",
    "mark_dirty_for_task",
    "mark_dirty_for_datetime",
    "mark_all_dirty",
]
