"""Class schedules CRUD endpoints."""

from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.deps import get_db
from app.api.v1.schemas.class_schedule import (
    ClassScheduleCreate, ClassScheduleUpdate, ClassScheduleResponse,
)
from app.models.class_schedule import ClassSchedule
from app.planner.triggers import mark_all_dirty

router = APIRouter()


@router.get("", response_model=list[ClassScheduleResponse])
async def list_class_schedules(
    session_type_id: str = Query(None),
    location_id: str = Query(None),
    day_of_week: int = Query(None, ge=0, le=6),
    is_active: bool = Query(True),
    limit: int = Query(100, le=500),
    offset: int = Query(0),
    db: AsyncSession = Depends(get_db),
):
    """List class schedules with optional filtering."""
    query = select(ClassSchedule)

    if session_type_id:
        query = query.where(ClassSchedule.session_type_id == session_type_id)
    if location_id:
        query = query.where(ClassSchedule.location_id == location_id)
    if day_of_week is not None:
        query = query.where(ClassSchedule.day_of_week == day_of_week)
    if is_active is not None:
        query = query.where(ClassSchedule.is_active == is_active)

    query = query.order_by(ClassSchedule.day_of_week, ClassSchedule.start_time).offset(offset).limit(limit)
    result = await db.execute(query)
    return result.scalars().all()


@router.get("/{schedule_id}", response_model=ClassScheduleResponse)
async def get_class_schedule(schedule_id: str, db: AsyncSession = Depends(get_db)):
    """Get a class schedule by ID."""
    result = await db.execute(select(ClassSchedule).where(ClassSchedule.id == schedule_id))
    schedule = result.scalar_one_or_none()
    if not schedule:
        raise HTTPException(status_code=404, detail="Class schedule not found")
    return schedule


@router.post("", response_model=ClassScheduleResponse, status_code=201)
async def create_class_schedule(
    schedule_in: ClassScheduleCreate,
    db: AsyncSession = Depends(get_db),
):
    """Create a new class schedule."""
    schedule = ClassSchedule(
        session_type_id=schedule_in.session_type_id,
        location_id=schedule_in.location_id,
        day_of_week=schedule_in.day_of_week,
        start_time=schedule_in.start_time,
        end_time=schedule_in.end_time,
        class_name=schedule_in.class_name,
        instructor=schedule_in.instructor,
        is_active=schedule_in.is_active,
        valid_from=schedule_in.valid_from,
        valid_until=schedule_in.valid_until,
        created_at=datetime.utcnow(),
        updated_at=datetime.utcnow(),
    )
    db.add(schedule)
    await db.flush()

    # Class schedules affect all future weeks
    await mark_all_dirty(db, reason="class_schedule_created")

    return schedule


@router.put("/{schedule_id}", response_model=ClassScheduleResponse)
async def update_class_schedule(
    schedule_id: str,
    schedule_in: ClassScheduleUpdate,
    db: AsyncSession = Depends(get_db),
):
    """Update a class schedule."""
    result = await db.execute(select(ClassSchedule).where(ClassSchedule.id == schedule_id))
    schedule = result.scalar_one_or_none()
    if not schedule:
        raise HTTPException(status_code=404, detail="Class schedule not found")

    update_data = schedule_in.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(schedule, field, value)

    schedule.updated_at = datetime.utcnow()

    # Class schedules affect all future weeks
    await mark_all_dirty(db, reason="class_schedule_updated")

    return schedule


@router.delete("/{schedule_id}", status_code=204)
async def delete_class_schedule(schedule_id: str, db: AsyncSession = Depends(get_db)):
    """Delete a class schedule."""
    result = await db.execute(select(ClassSchedule).where(ClassSchedule.id == schedule_id))
    schedule = result.scalar_one_or_none()
    if not schedule:
        raise HTTPException(status_code=404, detail="Class schedule not found")

    # Class schedules affect all future weeks
    await mark_all_dirty(db, reason="class_schedule_deleted")

    await db.delete(schedule)
