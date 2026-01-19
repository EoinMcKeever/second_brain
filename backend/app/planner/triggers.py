"""Dirty flag triggers for schedule invalidation."""

from datetime import datetime, timedelta
from typing import Optional

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.dirty_flag import DirtyFlag
from app.models.task import Task


def get_week_start(dt: datetime) -> datetime:
    """Get the Monday of the week containing the given datetime."""
    # Subtract days to get to Monday (weekday 0)
    days_since_monday = dt.weekday()
    monday = dt - timedelta(days=days_since_monday)
    return monday.replace(hour=0, minute=0, second=0, microsecond=0)


async def mark_dirty(
    db: AsyncSession,
    week_start: datetime,
    reason: Optional[str] = None,
) -> None:
    """Mark a specific week as dirty (needs re-solving).

    This does NOT trigger a solve - solves are explicit.
    """
    # Check if flag already exists
    result = await db.execute(
        select(DirtyFlag).where(DirtyFlag.week_start == week_start)
    )
    dirty_flag = result.scalar_one_or_none()

    if dirty_flag:
        dirty_flag.is_dirty = True
        dirty_flag.dirty_reason = reason
    else:
        dirty_flag = DirtyFlag(
            week_start=week_start,
            is_dirty=True,
            dirty_reason=reason,
        )
        db.add(dirty_flag)


async def mark_dirty_for_task(
    db: AsyncSession,
    task: Task,
    reason: Optional[str] = None,
) -> None:
    """Mark the week(s) affected by a task as dirty.

    Uses the task's due_date or scheduled_start to determine which week.
    If neither exists, marks the current week.
    """
    # Determine which datetime to use for the week
    relevant_date = task.due_date or task.scheduled_start or datetime.utcnow()
    week_start = get_week_start(relevant_date)
    await mark_dirty(db, week_start, reason)

    # If task has a scheduled time in a different week, mark that too
    if task.scheduled_start:
        scheduled_week = get_week_start(task.scheduled_start)
        if scheduled_week != week_start:
            await mark_dirty(db, scheduled_week, reason)


async def mark_dirty_for_datetime(
    db: AsyncSession,
    dt: datetime,
    reason: Optional[str] = None,
) -> None:
    """Mark the week containing a specific datetime as dirty."""
    week_start = get_week_start(dt)
    await mark_dirty(db, week_start, reason)


async def mark_all_dirty(
    db: AsyncSession,
    reason: Optional[str] = None,
    weeks_ahead: int = 4,
) -> None:
    """Mark multiple weeks as dirty (e.g., when rules change).

    Marks current week and the specified number of weeks ahead.
    """
    current_week = get_week_start(datetime.utcnow())

    for i in range(weeks_ahead + 1):
        week_start = current_week + timedelta(weeks=i)
        await mark_dirty(db, week_start, reason)


async def clear_dirty(
    db: AsyncSession,
    week_start: datetime,
) -> None:
    """Clear the dirty flag for a week after successful solve."""
    result = await db.execute(
        select(DirtyFlag).where(DirtyFlag.week_start == week_start)
    )
    dirty_flag = result.scalar_one_or_none()

    if dirty_flag:
        dirty_flag.is_dirty = False
        dirty_flag.last_solve_at = datetime.utcnow()
