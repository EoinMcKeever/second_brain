"""VenueHours model."""

from datetime import datetime
from typing import TYPE_CHECKING, Optional
import uuid

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

if TYPE_CHECKING:
    from app.models.location import Location


class VenueHours(Base):
    """Venue hours model - venue operating hours."""

    __tablename__ = "venue_hours"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    location_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("locations.id", ondelete="CASCADE"), nullable=False
    )
    day_of_week: Mapped[int] = mapped_column(Integer, nullable=False)  # 0-6
    open_time: Mapped[Optional[str]] = mapped_column(String(5), nullable=True)  # HH:MM, null = closed
    close_time: Mapped[Optional[str]] = mapped_column(String(5), nullable=True)  # HH:MM
    is_open: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, onupdate=datetime.utcnow
    )

    __table_args__ = (UniqueConstraint("location_id", "day_of_week", name="uq_venue_day"),)

    # Relationships
    location: Mapped["Location"] = relationship("Location", back_populates="venue_hours")
