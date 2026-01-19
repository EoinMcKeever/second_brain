"""SolveRun model - audit trail for optimization runs."""

from datetime import datetime
from typing import TYPE_CHECKING, Optional
import uuid

from sqlalchemy import DateTime, Integer, String, Text
from sqlalchemy import JSON
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

if TYPE_CHECKING:
    from app.models.schedule_block import ScheduleBlock


class SolveRun(Base):
    """Solve run model - audit trail for optimization runs."""

    __tablename__ = "solve_runs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    scope: Mapped[str] = mapped_column(String(20), nullable=False)  # week, day, remaining
    status: Mapped[str] = mapped_column(String(20), nullable=False)  # pending, running, optimal, feasible, infeasible, error
    week_start: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    week_end: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    target_date: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)  # For day-scoped solves
    optimization_time_ms: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    unscheduled_task_ids: Mapped[Optional[list]] = mapped_column(JSON, nullable=True)
    constraint_violations: Mapped[Optional[list]] = mapped_column(JSON, nullable=True)
    error_message: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    # Relationships
    schedule_blocks: Mapped[list["ScheduleBlock"]] = relationship(
        "ScheduleBlock", back_populates="solve_run"
    )
