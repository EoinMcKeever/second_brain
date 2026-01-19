"""Emergency mode schemas."""

from datetime import datetime
from typing import Optional

from app.api.v1.schemas.base import BaseSchema


class EmergencyStatusResponse(BaseSchema):
    """Schema for emergency status response."""

    active: bool
    started_at: Optional[datetime] = None


class EmergencyStartResponse(BaseSchema):
    """Schema for emergency start response."""

    active: bool
    started_at: datetime


class EmergencyEndResponse(BaseSchema):
    """Schema for emergency end response."""

    active: bool
    duration_minutes: int
    solve_triggered: bool
