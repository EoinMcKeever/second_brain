"""Task model."""

from datetime import datetime
from typing import TYPE_CHECKING, Optional
import uuid

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

if TYPE_CHECKING:
    from app.models.section import Section
    from app.models.goal import Goal
    from app.models.location import Location
    from app.models.session_type import SessionType
    from app.models.task_dependency import TaskDependency
    from app.models.note import Note
    from app.models.schedule_block import ScheduleBlock


class Task(Base):
    """Task model - mirrors frontend schema with all scheduling optimization fields."""

    __tablename__ = "tasks"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    section_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("sections.id", ondelete="CASCADE"), nullable=False
    )
    goal_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("goals.id", ondelete="SET NULL"), nullable=True
    )
    parent_task_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("tasks.id", ondelete="CASCADE"), nullable=True
    )
    sort_index: Mapped[int] = mapped_column(Integer, default=0)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(String(20), default="todo")  # todo, done
    priority: Mapped[int] = mapped_column(Integer, default=3)  # 1-5
    effort: Mapped[int] = mapped_column(Integer, default=3)  # 1-5
    duration_minutes: Mapped[int] = mapped_column(Integer, default=30)
    due_date: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    scheduled_start: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    scheduled_end: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    energy_level: Mapped[Optional[str]] = mapped_column(String(10), nullable=True)  # low, med, high
    time_window_start: Mapped[Optional[str]] = mapped_column(String(5), nullable=True)  # HH:MM
    time_window_end: Mapped[Optional[str]] = mapped_column(String(5), nullable=True)  # HH:MM
    reminder_enabled: Mapped[bool] = mapped_column(Boolean, default=True)
    reminder_offset_minutes: Mapped[int] = mapped_column(Integer, default=5)
    reminder_notification_id: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    is_archived: Mapped[bool] = mapped_column(Boolean, default=False)
    archived_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)

    # Scheduling optimization attributes
    task_type: Mapped[str] = mapped_column(String(30), default="general")
    custom_type_name: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    location_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("locations.id", ondelete="SET NULL"), nullable=True
    )
    frequency_type: Mapped[str] = mapped_column(String(20), default="once")  # once, daily, weekly, custom
    frequency_count: Mapped[int] = mapped_column(Integer, default=1)
    frequency_days: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)  # JSON array
    time_of_day_preference: Mapped[str] = mapped_column(String(20), default="any")
    is_flexible: Mapped[bool] = mapped_column(Boolean, default=True)
    must_start_after: Mapped[Optional[str]] = mapped_column(String(5), nullable=True)  # HH:MM
    must_end_before: Mapped[Optional[str]] = mapped_column(String(5), nullable=True)  # HH:MM
    can_be_split: Mapped[bool] = mapped_column(Boolean, default=False)
    min_session_minutes: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)

    # Exercise session link
    session_type_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("session_types.id", ondelete="SET NULL"), nullable=True
    )

    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, onupdate=datetime.utcnow
    )

    # Relationships
    section: Mapped["Section"] = relationship("Section", back_populates="tasks")
    goal: Mapped[Optional["Goal"]] = relationship("Goal", back_populates="tasks")
    parent_task: Mapped[Optional["Task"]] = relationship(
        "Task", remote_side="Task.id", back_populates="subtasks"
    )
    subtasks: Mapped[list["Task"]] = relationship("Task", back_populates="parent_task")
    location: Mapped[Optional["Location"]] = relationship("Location", back_populates="tasks")
    session_type: Mapped[Optional["SessionType"]] = relationship(
        "SessionType", back_populates="tasks"
    )
    dependencies: Mapped[list["TaskDependency"]] = relationship(
        "TaskDependency",
        foreign_keys="TaskDependency.task_id",
        back_populates="task",
    )
    dependents: Mapped[list["TaskDependency"]] = relationship(
        "TaskDependency",
        foreign_keys="TaskDependency.depends_on_task_id",
        back_populates="depends_on_task",
    )
    notes: Mapped[list["Note"]] = relationship("Note", back_populates="task")
    schedule_blocks: Mapped[list["ScheduleBlock"]] = relationship(
        "ScheduleBlock", back_populates="task"
    )
