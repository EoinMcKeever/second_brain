"""Locations CRUD endpoints."""

from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.deps import get_db
from app.api.v1.schemas.location import (
    LocationCreate, LocationUpdate, LocationResponse,
    LocationTravelTimeCreate, LocationTravelTimeResponse,
)
from app.models.location import Location, LocationTravelTime

router = APIRouter()


@router.get("", response_model=list[LocationResponse])
async def list_locations(
    limit: int = Query(100, le=500),
    offset: int = Query(0),
    db: AsyncSession = Depends(get_db),
):
    """List all locations."""
    query = select(Location).order_by(Location.sort_index).offset(offset).limit(limit)
    result = await db.execute(query)
    return result.scalars().all()


@router.get("/{location_id}", response_model=LocationResponse)
async def get_location(location_id: str, db: AsyncSession = Depends(get_db)):
    """Get a location by ID."""
    result = await db.execute(select(Location).where(Location.id == location_id))
    location = result.scalar_one_or_none()
    if not location:
        raise HTTPException(status_code=404, detail="Location not found")
    return location


@router.post("", response_model=LocationResponse, status_code=201)
async def create_location(location_in: LocationCreate, db: AsyncSession = Depends(get_db)):
    """Create a new location."""
    location = Location(
        name=location_in.name,
        address=location_in.address,
        latitude=location_in.latitude,
        longitude=location_in.longitude,
        icon=location_in.icon,
        color=location_in.color,
        is_default=location_in.is_default,
        sort_index=location_in.sort_index,
        venue_type=location_in.venue_type,
        always_available=location_in.always_available,
        created_at=datetime.utcnow(),
        updated_at=datetime.utcnow(),
    )
    db.add(location)
    await db.flush()
    return location


@router.put("/{location_id}", response_model=LocationResponse)
async def update_location(
    location_id: str,
    location_in: LocationUpdate,
    db: AsyncSession = Depends(get_db),
):
    """Update a location."""
    result = await db.execute(select(Location).where(Location.id == location_id))
    location = result.scalar_one_or_none()
    if not location:
        raise HTTPException(status_code=404, detail="Location not found")

    update_data = location_in.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(location, field, value)

    location.updated_at = datetime.utcnow()
    return location


@router.delete("/{location_id}", status_code=204)
async def delete_location(location_id: str, db: AsyncSession = Depends(get_db)):
    """Delete a location."""
    result = await db.execute(select(Location).where(Location.id == location_id))
    location = result.scalar_one_or_none()
    if not location:
        raise HTTPException(status_code=404, detail="Location not found")

    if location.is_default:
        raise HTTPException(status_code=400, detail="Cannot delete default location")

    await db.delete(location)


# Travel times endpoints
@router.get("/travel-times", response_model=list[LocationTravelTimeResponse])
async def list_travel_times(
    from_location_id: Optional[str] = Query(None),
    to_location_id: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
):
    """List travel times between locations."""
    query = select(LocationTravelTime)

    if from_location_id:
        query = query.where(LocationTravelTime.from_location_id == from_location_id)
    if to_location_id:
        query = query.where(LocationTravelTime.to_location_id == to_location_id)

    result = await db.execute(query)
    return result.scalars().all()


@router.post("/travel-times", response_model=LocationTravelTimeResponse, status_code=201)
async def create_travel_time(
    travel_time_in: LocationTravelTimeCreate,
    db: AsyncSession = Depends(get_db),
):
    """Create a new travel time between locations."""
    travel_time = LocationTravelTime(
        from_location_id=travel_time_in.from_location_id,
        to_location_id=travel_time_in.to_location_id,
        travel_minutes=travel_time_in.travel_minutes,
        travel_mode=travel_time_in.travel_mode,
        created_at=datetime.utcnow(),
        updated_at=datetime.utcnow(),
    )
    db.add(travel_time)
    await db.flush()
    return travel_time


@router.delete("/travel-times/{travel_time_id}", status_code=204)
async def delete_travel_time(travel_time_id: str, db: AsyncSession = Depends(get_db)):
    """Delete a travel time."""
    result = await db.execute(
        select(LocationTravelTime).where(LocationTravelTime.id == travel_time_id)
    )
    travel_time = result.scalar_one_or_none()
    if not travel_time:
        raise HTTPException(status_code=404, detail="Travel time not found")
    await db.delete(travel_time)
