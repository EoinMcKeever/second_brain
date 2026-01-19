"""Sport schemas."""

from datetime import datetime
from typing import Optional, Literal

from pydantic import Field

from app.api.v1.schemas.base import BaseSchema, TimestampMixin


TimeOfDayPreference = Literal["any", "morning", "afternoon", "evening", "night"]


class SportBase(BaseSchema):
    """Base sport fields."""

    name: str = Field(..., min_length=1, max_length=255)
    icon: Optional[str] = None
    color: Optional[str] = None
    sort_index: int = 0
    is_active: bool = True
    weekly_goal: Optional[int] = None
    preferred_time_of_day: TimeOfDayPreference = "any"


class SportCreate(SportBase):
    """Schema for creating a sport."""

    pass


class SportUpdate(BaseSchema):
    """Schema for updating a sport."""

    name: Optional[str] = Field(None, min_length=1, max_length=255)
    icon: Optional[str] = None
    color: Optional[str] = None
    sort_index: Optional[int] = None
    is_active: Optional[bool] = None
    weekly_goal: Optional[int] = None
    preferred_time_of_day: Optional[TimeOfDayPreference] = None


class SportResponse(SportBase, TimestampMixin):
    """Schema for sport response."""

    id: str
