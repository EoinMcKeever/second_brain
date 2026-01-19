"""Event schemas."""

from datetime import datetime
from typing import Optional

from pydantic import Field

from app.api.v1.schemas.base import BaseSchema, TimestampMixin


class EventBase(BaseSchema):
    """Base event fields."""

    title: str = Field(..., min_length=1, max_length=255)
    starts_at: datetime
    ends_at: datetime
    location: Optional[str] = None


class EventCreate(EventBase):
    """Schema for creating an event."""

    section_id: str


class EventUpdate(BaseSchema):
    """Schema for updating an event."""

    title: Optional[str] = Field(None, min_length=1, max_length=255)
    starts_at: Optional[datetime] = None
    ends_at: Optional[datetime] = None
    location: Optional[str] = None


class EventResponse(EventBase, TimestampMixin):
    """Schema for event response."""

    id: str
    section_id: str
