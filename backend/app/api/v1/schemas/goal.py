"""Goal schemas."""

from datetime import datetime
from typing import Optional, Literal

from pydantic import Field

from app.api.v1.schemas.base import BaseSchema, TimestampMixin


GoalStatus = Literal["active", "completed", "paused"]


class GoalBase(BaseSchema):
    """Base goal fields."""

    title: str = Field(..., min_length=1, max_length=255)
    description: Optional[str] = None
    target_date: Optional[datetime] = None
    status: GoalStatus = "active"


class GoalCreate(GoalBase):
    """Schema for creating a goal."""

    section_id: str


class GoalUpdate(BaseSchema):
    """Schema for updating a goal."""

    title: Optional[str] = Field(None, min_length=1, max_length=255)
    description: Optional[str] = None
    target_date: Optional[datetime] = None
    status: Optional[GoalStatus] = None
    is_archived: Optional[bool] = None


class GoalResponse(GoalBase, TimestampMixin):
    """Schema for goal response."""

    id: str
    section_id: str
    is_archived: bool
    archived_at: Optional[datetime] = None
