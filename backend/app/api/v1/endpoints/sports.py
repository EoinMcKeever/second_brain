"""Sports CRUD endpoints."""

from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.deps import get_db
from app.api.v1.schemas.sport import SportCreate, SportUpdate, SportResponse
from app.models.sport import Sport

router = APIRouter()


@router.get("", response_model=list[SportResponse])
async def list_sports(
    is_active: bool = Query(True),
    limit: int = Query(100, le=500),
    offset: int = Query(0),
    db: AsyncSession = Depends(get_db),
):
    """List sports with optional filtering."""
    query = select(Sport)
    if is_active is not None:
        query = query.where(Sport.is_active == is_active)

    query = query.order_by(Sport.sort_index).offset(offset).limit(limit)
    result = await db.execute(query)
    return result.scalars().all()


@router.get("/{sport_id}", response_model=SportResponse)
async def get_sport(sport_id: str, db: AsyncSession = Depends(get_db)):
    """Get a sport by ID."""
    result = await db.execute(select(Sport).where(Sport.id == sport_id))
    sport = result.scalar_one_or_none()
    if not sport:
        raise HTTPException(status_code=404, detail="Sport not found")
    return sport


@router.post("", response_model=SportResponse, status_code=201)
async def create_sport(sport_in: SportCreate, db: AsyncSession = Depends(get_db)):
    """Create a new sport."""
    sport = Sport(
        name=sport_in.name,
        icon=sport_in.icon,
        color=sport_in.color,
        sort_index=sport_in.sort_index,
        is_active=sport_in.is_active,
        weekly_goal=sport_in.weekly_goal,
        preferred_time_of_day=sport_in.preferred_time_of_day,
        created_at=datetime.utcnow(),
        updated_at=datetime.utcnow(),
    )
    db.add(sport)
    await db.flush()
    return sport


@router.put("/{sport_id}", response_model=SportResponse)
async def update_sport(
    sport_id: str,
    sport_in: SportUpdate,
    db: AsyncSession = Depends(get_db),
):
    """Update a sport."""
    result = await db.execute(select(Sport).where(Sport.id == sport_id))
    sport = result.scalar_one_or_none()
    if not sport:
        raise HTTPException(status_code=404, detail="Sport not found")

    update_data = sport_in.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(sport, field, value)

    sport.updated_at = datetime.utcnow()
    return sport


@router.delete("/{sport_id}", status_code=204)
async def delete_sport(sport_id: str, db: AsyncSession = Depends(get_db)):
    """Delete a sport."""
    result = await db.execute(select(Sport).where(Sport.id == sport_id))
    sport = result.scalar_one_or_none()
    if not sport:
        raise HTTPException(status_code=404, detail="Sport not found")
    await db.delete(sport)
