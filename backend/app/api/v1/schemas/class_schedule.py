"""Class schedule schemas."""

from datetime import datetime
from typing import Optional

from pydantic import Field

from app.api.v1.schemas.base import BaseSchema, TimestampMixin


class ClassScheduleBase(BaseSchema):
    """Base class schedule fields."""

    day_of_week: int = Field(..., ge=0, le=6)
    start_time: str = Field(..., pattern=r"^\d{2}:\d{2}$")
    end_time: str = Field(..., pattern=r"^\d{2}:\d{2}$")
    class_name: Optional[str] = None
    instructor: Optional[str] = None
    is_active: bool = True
    valid_from: Optional[datetime] = None
    valid_until: Optional[datetime] = None


class ClassScheduleCreate(ClassScheduleBase):
    """Schema for creating a class schedule."""

    session_type_id: str
    location_id: str


class ClassScheduleUpdate(BaseSchema):
    """Schema for updating a class schedule."""

    day_of_week: Optional[int] = Field(None, ge=0, le=6)
    start_time: Optional[str] = Field(None, pattern=r"^\d{2}:\d{2}$")
    end_time: Optional[str] = Field(None, pattern=r"^\d{2}:\d{2}$")
    class_name: Optional[str] = None
    instructor: Optional[str] = None
    is_active: Optional[bool] = None
    valid_from: Optional[datetime] = None
    valid_until: Optional[datetime] = None


class ClassScheduleResponse(ClassScheduleBase, TimestampMixin):
    """Schema for class schedule response."""

    id: str
    session_type_id: str
    location_id: str
