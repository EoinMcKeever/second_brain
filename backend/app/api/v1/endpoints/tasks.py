"""Tasks CRUD endpoints."""

from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.deps import get_db
from app.api.v1.schemas.task import TaskCreate, TaskUpdate, TaskResponse
from app.models.task import Task
from app.planner.triggers import mark_dirty_for_task

router = APIRouter()

# Fields that trigger dirty marking when changed
DIRTY_TRIGGER_FIELDS = {
    "duration_minutes", "priority", "due_date", "location_id",
    "task_type", "time_of_day_preference", "is_flexible",
    "must_start_after", "must_end_before", "status"
}


@router.get("", response_model=list[TaskResponse])
async def list_tasks(
    section_id: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    is_archived: bool = Query(False),
    limit: int = Query(100, le=500),
    offset: int = Query(0),
    db: AsyncSession = Depends(get_db),
):
    """List tasks with optional filtering."""
    query = select(Task).where(Task.is_archived == is_archived)

    if section_id:
        query = query.where(Task.section_id == section_id)
    if status:
        query = query.where(Task.status == status)

    query = query.order_by(Task.sort_index).offset(offset).limit(limit)
    result = await db.execute(query)
    return result.scalars().all()


@router.get("/{task_id}", response_model=TaskResponse)
async def get_task(task_id: str, db: AsyncSession = Depends(get_db)):
    """Get a task by ID."""
    result = await db.execute(select(Task).where(Task.id == task_id))
    task = result.scalar_one_or_none()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    return task


@router.post("", response_model=TaskResponse, status_code=201)
async def create_task(task_in: TaskCreate, db: AsyncSession = Depends(get_db)):
    """Create a new task."""
    task = Task(
        section_id=task_in.section_id,
        goal_id=task_in.goal_id,
        parent_task_id=task_in.parent_task_id,
        sort_index=task_in.sort_index,
        title=task_in.title,
        description=task_in.description,
        status=task_in.status,
        priority=task_in.priority,
        effort=task_in.effort,
        duration_minutes=task_in.duration_minutes,
        due_date=task_in.due_date,
        energy_level=task_in.energy_level,
        time_window_start=task_in.time_window_start,
        time_window_end=task_in.time_window_end,
        reminder_enabled=task_in.reminder_enabled,
        reminder_offset_minutes=task_in.reminder_offset_minutes,
        task_type=task_in.task_type,
        custom_type_name=task_in.custom_type_name,
        location_id=task_in.location_id,
        frequency_type=task_in.frequency_type,
        frequency_count=task_in.frequency_count,
        frequency_days=task_in.frequency_days,
        time_of_day_preference=task_in.time_of_day_preference,
        is_flexible=task_in.is_flexible,
        must_start_after=task_in.must_start_after,
        must_end_before=task_in.must_end_before,
        can_be_split=task_in.can_be_split,
        min_session_minutes=task_in.min_session_minutes,
        session_type_id=task_in.session_type_id,
        created_at=datetime.utcnow(),
        updated_at=datetime.utcnow(),
    )
    db.add(task)
    await db.flush()

    # Mark affected week as dirty
    await mark_dirty_for_task(db, task, reason="task_created")

    return task


@router.put("/{task_id}", response_model=TaskResponse)
async def update_task(
    task_id: str,
    task_in: TaskUpdate,
    db: AsyncSession = Depends(get_db),
):
    """Update a task."""
    result = await db.execute(select(Task).where(Task.id == task_id))
    task = result.scalar_one_or_none()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")

    # Check if any dirty-triggering fields changed
    update_data = task_in.model_dump(exclude_unset=True)
    should_mark_dirty = any(
        field in update_data and getattr(task, field) != update_data[field]
        for field in DIRTY_TRIGGER_FIELDS
    )

    # Update fields
    for field, value in update_data.items():
        setattr(task, field, value)

    task.updated_at = datetime.utcnow()

    if should_mark_dirty:
        await mark_dirty_for_task(db, task, reason="task_updated")

    return task


@router.delete("/{task_id}", status_code=204)
async def delete_task(task_id: str, db: AsyncSession = Depends(get_db)):
    """Delete a task."""
    result = await db.execute(select(Task).where(Task.id == task_id))
    task = result.scalar_one_or_none()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")

    # Mark affected week as dirty before deletion
    await mark_dirty_for_task(db, task, reason="task_deleted")

    await db.delete(task)
