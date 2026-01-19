"""Emergency mode endpoints."""

from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.deps import get_db
from app.api.v1.schemas.emergency import (
    EmergencyStatusResponse, EmergencyStartResponse, EmergencyEndResponse,
)
from app.models.user_settings import UserSettings
from app.services.emergency_service import EmergencyService

router = APIRouter()


async def get_or_create_settings(db: AsyncSession) -> UserSettings:
    """Get or create user settings."""
    result = await db.execute(select(UserSettings).limit(1))
    settings = result.scalar_one_or_none()

    if not settings:
        settings = UserSettings(
            created_at=datetime.utcnow(),
            updated_at=datetime.utcnow(),
        )
        db.add(settings)
        await db.flush()

    return settings


@router.get("/status", response_model=EmergencyStatusResponse)
async def get_emergency_status(db: AsyncSession = Depends(get_db)):
    """Get current emergency mode status."""
    settings = await get_or_create_settings(db)

    return EmergencyStatusResponse(
        active=settings.emergency_active,
        started_at=settings.emergency_started_at,
    )


@router.post("/start", response_model=EmergencyStartResponse)
async def start_emergency(db: AsyncSession = Depends(get_db)):
    """Start emergency mode."""
    settings = await get_or_create_settings(db)

    if settings.emergency_active:
        raise HTTPException(status_code=400, detail="Emergency mode already active")

    settings.emergency_active = True
    settings.emergency_started_at = datetime.utcnow()
    settings.updated_at = datetime.utcnow()

    return EmergencyStartResponse(
        active=True,
        started_at=settings.emergency_started_at,
    )


@router.post("/end", response_model=EmergencyEndResponse)
async def end_emergency(db: AsyncSession = Depends(get_db)):
    """End emergency mode and trigger remaining week solve."""
    settings = await get_or_create_settings(db)

    if not settings.emergency_active:
        raise HTTPException(status_code=400, detail="Emergency mode not active")

    # Calculate duration
    started_at = settings.emergency_started_at
    ended_at = datetime.utcnow()
    duration_minutes = int((ended_at - started_at).total_seconds() / 60)

    # End emergency mode
    settings.emergency_active = False
    settings.updated_at = datetime.utcnow()

    # Trigger remaining week solve
    emergency_service = EmergencyService(db)
    solve_triggered = await emergency_service.end_emergency(started_at, ended_at)

    return EmergencyEndResponse(
        active=False,
        duration_minutes=duration_minutes,
        solve_triggered=solve_triggered,
    )
