"""Location models."""

from datetime import datetime
from typing import TYPE_CHECKING, Optional
import uuid

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

if TYPE_CHECKING:
    from app.models.task import Task
    from app.models.session_type import SessionType
    from app.models.class_schedule import ClassSchedule
    from app.models.venue_hours import VenueHours
    from app.models.schedule_block import ScheduleBlock


class Location(Base):
    """Location model - physical locations where tasks can be performed."""

    __tablename__ = "locations"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    address: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    latitude: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    longitude: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    icon: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    color: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    is_default: Mapped[bool] = mapped_column(Boolean, default=False)
    sort_index: Mapped[int] = mapped_column(Integer, default=0)
    venue_type: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)  # gym, studio, outdoor, home, pool, other
    always_available: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, onupdate=datetime.utcnow
    )

    # Relationships
    tasks: Mapped[list["Task"]] = relationship("Task", back_populates="location")
    session_types: Mapped[list["SessionType"]] = relationship(
        "SessionType", back_populates="default_location"
    )
    class_schedules: Mapped[list["ClassSchedule"]] = relationship(
        "ClassSchedule", back_populates="location"
    )
    venue_hours: Mapped[list["VenueHours"]] = relationship("VenueHours", back_populates="location")
    travel_times_from: Mapped[list["LocationTravelTime"]] = relationship(
        "LocationTravelTime",
        foreign_keys="LocationTravelTime.from_location_id",
        back_populates="from_location",
    )
    travel_times_to: Mapped[list["LocationTravelTime"]] = relationship(
        "LocationTravelTime",
        foreign_keys="LocationTravelTime.to_location_id",
        back_populates="to_location",
    )
    schedule_blocks: Mapped[list["ScheduleBlock"]] = relationship(
        "ScheduleBlock", back_populates="location"
    )


class LocationTravelTime(Base):
    """Travel time between locations."""

    __tablename__ = "location_travel_times"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    from_location_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("locations.id", ondelete="CASCADE"), nullable=False
    )
    to_location_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("locations.id", ondelete="CASCADE"), nullable=False
    )
    travel_minutes: Mapped[int] = mapped_column(Integer, nullable=False)
    travel_mode: Mapped[str] = mapped_column(String(20), default="driving")  # driving, transit, walking, cycling
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, onupdate=datetime.utcnow
    )

    __table_args__ = (
        UniqueConstraint(
            "from_location_id", "to_location_id", "travel_mode", name="uq_travel_time"
        ),
    )

    # Relationships
    from_location: Mapped["Location"] = relationship(
        "Location", foreign_keys=[from_location_id], back_populates="travel_times_from"
    )
    to_location: Mapped["Location"] = relationship(
        "Location", foreign_keys=[to_location_id], back_populates="travel_times_to"
    )
