"""Section schemas."""

from datetime import datetime
from typing import Optional

from pydantic import Field

from app.api.v1.schemas.base import BaseSchema, TimestampMixin


class SectionBase(BaseSchema):
    """Base section fields."""

    name: str = Field(..., min_length=1, max_length=255)
    icon: Optional[str] = None
    color: Optional[str] = None
    order_index: int = 0


class SectionCreate(SectionBase):
    """Schema for creating a section."""

    pass


class SectionUpdate(BaseSchema):
    """Schema for updating a section."""

    name: Optional[str] = Field(None, min_length=1, max_length=255)
    icon: Optional[str] = None
    color: Optional[str] = None
    order_index: Optional[int] = None


class SectionResponse(SectionBase, TimestampMixin):
    """Schema for section response."""

    id: str
    is_system: bool
    system_key: Optional[str] = None
