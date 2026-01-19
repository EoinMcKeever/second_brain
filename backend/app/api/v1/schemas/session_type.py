"""Session type schemas."""

from datetime import datetime
from typing import Any, Optional, Literal

from pydantic import Field

from app.api.v1.schemas.base import BaseSchema, TimestampMixin


SchedulingMode = Literal["FLEX", "FIXED_OPTIONS"]


class SessionTypeBase(BaseSchema):
    """Base session type fields."""

    name: str = Field(..., min_length=1, max_length=255)
    scheduling_mode: SchedulingMode = "FLEX"
    default_duration_minutes: int = 60
    intensity_level: int = Field(3, ge=1, le=5)
    muscle_groups: Optional[list[str]] = None
    icon: Optional[str] = None
    color: Optional[str] = None
    sort_index: int = 0
    is_active: bool = True


class SessionTypeCreate(SessionTypeBase):
    """Schema for creating a session type."""

    sport_id: str
    default_location_id: Optional[str] = None


class SessionTypeUpdate(BaseSchema):
    """Schema for updating a session type."""

    name: Optional[str] = Field(None, min_length=1, max_length=255)
    scheduling_mode: Optional[SchedulingMode] = None
    default_duration_minutes: Optional[int] = None
    default_location_id: Optional[str] = None
    intensity_level: Optional[int] = Field(None, ge=1, le=5)
    muscle_groups: Optional[list[str]] = None
    icon: Optional[str] = None
    color: Optional[str] = None
    sort_index: Optional[int] = None
    is_active: Optional[bool] = None


class SessionTypeResponse(SessionTypeBase, TimestampMixin):
    """Schema for session type response."""

    id: str
    sport_id: str
    default_location_id: Optional[str] = None
