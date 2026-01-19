"""Pydantic schemas for API request/response models."""

from app.api.v1.schemas.section import SectionCreate, SectionUpdate, SectionResponse
from app.api.v1.schemas.goal import GoalCreate, GoalUpdate, GoalResponse
from app.api.v1.schemas.task import TaskCreate, TaskUpdate, TaskResponse
from app.api.v1.schemas.event import EventCreate, EventUpdate, EventResponse
from app.api.v1.schemas.location import (
    LocationCreate, LocationUpdate, LocationResponse,
    LocationTravelTimeCreate, LocationTravelTimeResponse,
)
from app.api.v1.schemas.scheduling_rule import (
    SchedulingRuleCreate, SchedulingRuleUpdate, SchedulingRuleResponse,
)
from app.api.v1.schemas.sport import SportCreate, SportUpdate, SportResponse
from app.api.v1.schemas.session_type import SessionTypeCreate, SessionTypeUpdate, SessionTypeResponse
from app.api.v1.schemas.class_schedule import ClassScheduleCreate, ClassScheduleUpdate, ClassScheduleResponse
from app.api.v1.schemas.schedule import (
    ScheduleBlockResponse, ScheduleOptimizationResult, SolveRequest, SolveResponse,
)
from app.api.v1.schemas.emergency import EmergencyStatusResponse

__all__ = [
    "SectionCreate", "SectionUpdate", "SectionResponse",
    "GoalCreate", "GoalUpdate", "GoalResponse",
    "TaskCreate", "TaskUpdate", "TaskResponse",
    "EventCreate", "EventUpdate", "EventResponse",
    "LocationCreate", "LocationUpdate", "LocationResponse",
    "LocationTravelTimeCreate", "LocationTravelTimeResponse",
    "SchedulingRuleCreate", "SchedulingRuleUpdate", "SchedulingRuleResponse",
    "SportCreate", "SportUpdate", "SportResponse",
    "SessionTypeCreate", "SessionTypeUpdate", "SessionTypeResponse",
    "ClassScheduleCreate", "ClassScheduleUpdate", "ClassScheduleResponse",
    "ScheduleBlockResponse", "ScheduleOptimizationResult", "SolveRequest", "SolveResponse",
    "EmergencyStatusResponse",
]
