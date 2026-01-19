"""Scheduling rule schemas."""

from datetime import datetime
from typing import Any, Optional, Literal

from pydantic import Field

from app.api.v1.schemas.base import BaseSchema, TimestampMixin


RuleType = Literal[
    "sequence", "time_block", "max_duration", "min_gap",
    "location_group", "energy_match", "custom"
]


class SchedulingRuleBase(BaseSchema):
    """Base scheduling rule fields."""

    name: str = Field(..., min_length=1, max_length=255)
    description: Optional[str] = None
    rule_type: RuleType
    is_active: bool = True
    priority: int = Field(5, ge=1, le=10)
    config: dict[str, Any]
    sort_index: int = 0


class SchedulingRuleCreate(SchedulingRuleBase):
    """Schema for creating a scheduling rule."""

    pass


class SchedulingRuleUpdate(BaseSchema):
    """Schema for updating a scheduling rule."""

    name: Optional[str] = Field(None, min_length=1, max_length=255)
    description: Optional[str] = None
    is_active: Optional[bool] = None
    priority: Optional[int] = Field(None, ge=1, le=10)
    config: Optional[dict[str, Any]] = None
    sort_index: Optional[int] = None


class SchedulingRuleResponse(SchedulingRuleBase, TimestampMixin):
    """Schema for scheduling rule response."""

    id: str
