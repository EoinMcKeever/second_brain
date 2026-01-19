"""Events CRUD endpoints."""

from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.deps import get_db
from app.api.v1.schemas.event import EventCreate, EventUpdate, EventResponse
from app.models.event import Event
from app.planner.triggers import mark_dirty_for_datetime

router = APIRouter()


@router.get("", response_model=list[EventResponse])
async def list_events(
    section_id: Optional[str] = Query(None),
    start_after: Optional[datetime] = Query(None),
    end_before: Optional[datetime] = Query(None),
    limit: int = Query(100, le=500),
    offset: int = Query(0),
    db: AsyncSession = Depends(get_db),
):
    """List events with optional filtering."""
    query = select(Event)

    if section_id:
        query = query.where(Event.section_id == section_id)
    if start_after:
        query = query.where(Event.starts_at >= start_after)
    if end_before:
        query = query.where(Event.ends_at <= end_before)

    query = query.order_by(Event.starts_at).offset(offset).limit(limit)
    result = await db.execute(query)
    return result.scalars().all()


@router.get("/{event_id}", response_model=EventResponse)
async def get_event(event_id: str, db: AsyncSession = Depends(get_db)):
    """Get an event by ID."""
    result = await db.execute(select(Event).where(Event.id == event_id))
    event = result.scalar_one_or_none()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    return event


@router.post("", response_model=EventResponse, status_code=201)
async def create_event(event_in: EventCreate, db: AsyncSession = Depends(get_db)):
    """Create a new event."""
    event = Event(
        section_id=event_in.section_id,
        title=event_in.title,
        starts_at=event_in.starts_at,
        ends_at=event_in.ends_at,
        location=event_in.location,
        created_at=datetime.utcnow(),
        updated_at=datetime.utcnow(),
    )
    db.add(event)
    await db.flush()

    # Mark affected week as dirty
    await mark_dirty_for_datetime(db, event.starts_at, reason="event_created")

    return event


@router.put("/{event_id}", response_model=EventResponse)
async def update_event(
    event_id: str,
    event_in: EventUpdate,
    db: AsyncSession = Depends(get_db),
):
    """Update an event."""
    result = await db.execute(select(Event).where(Event.id == event_id))
    event = result.scalar_one_or_none()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    old_starts_at = event.starts_at
    update_data = event_in.model_dump(exclude_unset=True)

    for field, value in update_data.items():
        setattr(event, field, value)

    event.updated_at = datetime.utcnow()

    # Mark both old and new weeks as dirty if time changed
    await mark_dirty_for_datetime(db, old_starts_at, reason="event_updated")
    if event.starts_at != old_starts_at:
        await mark_dirty_for_datetime(db, event.starts_at, reason="event_updated")

    return event


@router.delete("/{event_id}", status_code=204)
async def delete_event(event_id: str, db: AsyncSession = Depends(get_db)):
    """Delete an event."""
    result = await db.execute(select(Event).where(Event.id == event_id))
    event = result.scalar_one_or_none()
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    # Mark affected week as dirty before deletion
    await mark_dirty_for_datetime(db, event.starts_at, reason="event_deleted")

    await db.delete(event)
