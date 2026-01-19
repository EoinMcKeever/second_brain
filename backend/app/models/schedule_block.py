"""ScheduleBlock model - optimizer output."""

from datetime import datetime
from typing import TYPE_CHECKING, Optional
import uuid

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String
from sqlalchemy import JSON
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

if TYPE_CHECKING:
    from app.models.task import Task
    from app.models.location import Location
    from app.models.solve_run import SolveRun


class ScheduleBlock(Base):
    """Schedule block model - derived optimization output."""

    __tablename__ = "schedule_blocks"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    solve_run_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("solve_runs.id", ondelete="CASCADE"), nullable=False
    )
    task_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("tasks.id", ondelete="SET NULL"), nullable=True
    )
    block_type: Mapped[str] = mapped_column(String(20), nullable=False)  # task, travel, sleep, routine, emergency
    scheduled_start: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    scheduled_end: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    location_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("locations.id", ondelete="SET NULL"), nullable=True
    )
    is_locked: Mapped[bool] = mapped_column(Boolean, default=False)
    day_of_week: Mapped[int] = mapped_column(Integer, nullable=False)  # 0-6 (Mon-Sun)
    slot_index: Mapped[int] = mapped_column(Integer, nullable=False)  # For stability penalty
    meta: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)  # {dropped, late_by_minutes, moved_by}

    # Relationships
    solve_run: Mapped["SolveRun"] = relationship("SolveRun", back_populates="schedule_blocks")
    task: Mapped[Optional["Task"]] = relationship("Task", back_populates="schedule_blocks")
    location: Mapped[Optional["Location"]] = relationship("Location", back_populates="schedule_blocks")
