"""Session types CRUD endpoints."""

from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.deps import get_db
from app.api.v1.schemas.session_type import (
    SessionTypeCreate, SessionTypeUpdate, SessionTypeResponse,
)
from app.models.session_type import SessionType

router = APIRouter()


@router.get("", response_model=list[SessionTypeResponse])
async def list_session_types(
    sport_id: str = Query(None),
    is_active: bool = Query(True),
    limit: int = Query(100, le=500),
    offset: int = Query(0),
    db: AsyncSession = Depends(get_db),
):
    """List session types with optional filtering."""
    query = select(SessionType)

    if sport_id:
        query = query.where(SessionType.sport_id == sport_id)
    if is_active is not None:
        query = query.where(SessionType.is_active == is_active)

    query = query.order_by(SessionType.sort_index).offset(offset).limit(limit)
    result = await db.execute(query)
    return result.scalars().all()


@router.get("/{session_type_id}", response_model=SessionTypeResponse)
async def get_session_type(session_type_id: str, db: AsyncSession = Depends(get_db)):
    """Get a session type by ID."""
    result = await db.execute(select(SessionType).where(SessionType.id == session_type_id))
    session_type = result.scalar_one_or_none()
    if not session_type:
        raise HTTPException(status_code=404, detail="Session type not found")
    return session_type


@router.post("", response_model=SessionTypeResponse, status_code=201)
async def create_session_type(
    session_type_in: SessionTypeCreate,
    db: AsyncSession = Depends(get_db),
):
    """Create a new session type."""
    session_type = SessionType(
        sport_id=session_type_in.sport_id,
        name=session_type_in.name,
        scheduling_mode=session_type_in.scheduling_mode,
        default_duration_minutes=session_type_in.default_duration_minutes,
        default_location_id=session_type_in.default_location_id,
        intensity_level=session_type_in.intensity_level,
        muscle_groups=session_type_in.muscle_groups,
        icon=session_type_in.icon,
        color=session_type_in.color,
        sort_index=session_type_in.sort_index,
        is_active=session_type_in.is_active,
        created_at=datetime.utcnow(),
        updated_at=datetime.utcnow(),
    )
    db.add(session_type)
    await db.flush()
    return session_type


@router.put("/{session_type_id}", response_model=SessionTypeResponse)
async def update_session_type(
    session_type_id: str,
    session_type_in: SessionTypeUpdate,
    db: AsyncSession = Depends(get_db),
):
    """Update a session type."""
    result = await db.execute(select(SessionType).where(SessionType.id == session_type_id))
    session_type = result.scalar_one_or_none()
    if not session_type:
        raise HTTPException(status_code=404, detail="Session type not found")

    update_data = session_type_in.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(session_type, field, value)

    session_type.updated_at = datetime.utcnow()
    return session_type


@router.delete("/{session_type_id}", status_code=204)
async def delete_session_type(session_type_id: str, db: AsyncSession = Depends(get_db)):
    """Delete a session type."""
    result = await db.execute(select(SessionType).where(SessionType.id == session_type_id))
    session_type = result.scalar_one_or_none()
    if not session_type:
        raise HTTPException(status_code=404, detail="Session type not found")
    await db.delete(session_type)
