"""UserSettings model."""

from datetime import datetime, time
from typing import Optional
import uuid

from sqlalchemy import Boolean, DateTime, Integer, String, Time
from sqlalchemy import JSON
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class UserSettings(Base):
    """User settings model - global configuration for the optimizer."""

    __tablename__ = "user_settings"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))

    # Sleep schedule (weekday vs weekend)
    sleep_weekday_start: Mapped[time] = mapped_column(Time, default=time(0, 30))
    sleep_weekday_end: Mapped[time] = mapped_column(Time, default=time(8, 30))
    sleep_weekend_start: Mapped[time] = mapped_column(Time, default=time(0, 30))
    sleep_weekend_end: Mapped[time] = mapped_column(Time, default=time(8, 30))

    # Routines
    morning_routine_minutes: Mapped[int] = mapped_column(Integer, default=60)
    evening_routine_minutes: Mapped[int] = mapped_column(Integer, default=60)

    # Constraints
    max_outings_per_day: Mapped[int] = mapped_column(Integer, default=2)
    travel_default_minutes: Mapped[int] = mapped_column(Integer, default=15)
    max_deep_work_minutes_per_day: Mapped[int] = mapped_column(Integer, default=240)

    # Emergency
    emergency_active: Mapped[bool] = mapped_column(Boolean, default=False)
    emergency_started_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)

    # Optimization weights
    stability_weight: Mapped[int] = mapped_column(Integer, default=100)
    weights: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)  # {w_unscheduled, w_deadline_late, w_outing_used, etc.}

    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, onupdate=datetime.utcnow
    )
