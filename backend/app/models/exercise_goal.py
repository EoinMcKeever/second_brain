"""ExerciseGoal model."""

from datetime import datetime
from typing import TYPE_CHECKING, Optional
import uuid

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, UniqueConstraint
from sqlalchemy import JSON
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

if TYPE_CHECKING:
    from app.models.session_type import SessionType


class ExerciseGoal(Base):
    """Exercise goal model - weekly frequency goals for session types."""

    __tablename__ = "exercise_goals"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    session_type_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("session_types.id", ondelete="CASCADE"), nullable=False, unique=True
    )
    min_per_week: Mapped[int] = mapped_column(Integer, default=1)
    preferred_days: Mapped[Optional[list]] = mapped_column(JSON, nullable=True)  # [0-6]
    preferred_time_of_day: Mapped[str] = mapped_column(String(20), default="any")
    min_duration_minutes: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    max_duration_minutes: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, onupdate=datetime.utcnow
    )

    # Relationships
    session_type: Mapped["SessionType"] = relationship(
        "SessionType", back_populates="exercise_goal"
    )
