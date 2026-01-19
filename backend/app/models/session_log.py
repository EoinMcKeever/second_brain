"""SessionLog model."""

from datetime import datetime
from typing import TYPE_CHECKING, Optional
import uuid

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text
from sqlalchemy import JSON
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

if TYPE_CHECKING:
    from app.models.session_type import SessionType


class SessionLog(Base):
    """Session log model - detailed workout tracking."""

    __tablename__ = "session_logs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    session_type_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("session_types.id", ondelete="CASCADE"), nullable=False
    )
    task_id: Mapped[Optional[str]] = mapped_column(String(36), nullable=True)  # Soft reference to avoid circular dep
    completed_at: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    duration_minutes: Mapped[int] = mapped_column(Integer, nullable=False)
    perceived_effort: Mapped[int] = mapped_column(Integer, default=5)  # RPE 1-10
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    exercise_results: Mapped[Optional[list]] = mapped_column(JSON, nullable=True)
    week_number: Mapped[int] = mapped_column(Integer, nullable=False)
    year_number: Mapped[int] = mapped_column(Integer, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, onupdate=datetime.utcnow
    )

    # Relationships
    session_type: Mapped["SessionType"] = relationship("SessionType", back_populates="session_logs")
