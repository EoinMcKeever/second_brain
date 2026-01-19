"""SessionType model."""

from datetime import datetime
from typing import TYPE_CHECKING, Optional
import uuid

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String
from sqlalchemy import JSON
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

if TYPE_CHECKING:
    from app.models.sport import Sport
    from app.models.location import Location
    from app.models.task import Task
    from app.models.class_schedule import ClassSchedule
    from app.models.exercise_goal import ExerciseGoal
    from app.models.session_log import SessionLog


class SessionType(Base):
    """Session type model - specific workout types within a sport."""

    __tablename__ = "session_types"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    sport_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("sports.id", ondelete="CASCADE"), nullable=False
    )
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    scheduling_mode: Mapped[str] = mapped_column(String(20), default="FLEX")  # FLEX or FIXED_OPTIONS
    default_duration_minutes: Mapped[int] = mapped_column(Integer, default=60)
    default_location_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("locations.id", ondelete="SET NULL"), nullable=True
    )
    intensity_level: Mapped[int] = mapped_column(Integer, default=3)  # 1-5
    muscle_groups: Mapped[Optional[list]] = mapped_column(JSON, nullable=True)
    icon: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    color: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    sort_index: Mapped[int] = mapped_column(Integer, default=0)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, onupdate=datetime.utcnow
    )

    # Relationships
    sport: Mapped["Sport"] = relationship("Sport", back_populates="session_types")
    default_location: Mapped[Optional["Location"]] = relationship(
        "Location", back_populates="session_types"
    )
    tasks: Mapped[list["Task"]] = relationship("Task", back_populates="session_type")
    class_schedules: Mapped[list["ClassSchedule"]] = relationship(
        "ClassSchedule", back_populates="session_type"
    )
    exercise_goal: Mapped[Optional["ExerciseGoal"]] = relationship(
        "ExerciseGoal", back_populates="session_type", uselist=False
    )
    session_logs: Mapped[list["SessionLog"]] = relationship(
        "SessionLog", back_populates="session_type"
    )
