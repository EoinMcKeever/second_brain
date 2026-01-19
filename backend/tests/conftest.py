"""Pytest configuration and fixtures."""

import asyncio
from datetime import datetime, time
from typing import AsyncGenerator

import pytest
import pytest_asyncio
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine, async_sessionmaker

from app.database import Base
from app.models import *  # noqa: F401, F403 - Import all models


# Use SQLite for testing
TEST_DATABASE_URL = "sqlite+aiosqlite:///:memory:"


@pytest.fixture(scope="session")
def event_loop():
    """Create event loop for async tests."""
    loop = asyncio.get_event_loop_policy().new_event_loop()
    yield loop
    loop.close()


@pytest_asyncio.fixture
async def db_engine():
    """Create test database engine."""
    engine = create_async_engine(TEST_DATABASE_URL, echo=False)

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    yield engine

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)

    await engine.dispose()


@pytest_asyncio.fixture
async def db_session(db_engine) -> AsyncGenerator[AsyncSession, None]:
    """Create test database session."""
    async_session_factory = async_sessionmaker(
        db_engine,
        class_=AsyncSession,
        expire_on_commit=False,
    )

    async with async_session_factory() as session:
        yield session
        await session.rollback()


@pytest.fixture
def sample_week_start():
    """Sample week start (Monday)."""
    return datetime(2026, 1, 19, 0, 0, 0)  # Monday


@pytest.fixture
def sample_sleep_schedule():
    """Sample sleep schedule."""
    from app.planner.types import SleepSchedule

    return SleepSchedule(
        weekday_start=time(0, 30),
        weekday_end=time(8, 30),
        weekend_start=time(0, 30),
        weekend_end=time(8, 30),
    )


@pytest.fixture
def sample_user_constraints(sample_sleep_schedule):
    """Sample user constraints."""
    from app.planner.types import UserConstraints

    return UserConstraints(
        sleep_schedule=sample_sleep_schedule,
        morning_routine_slots=4,  # 1 hour
        evening_routine_slots=4,
        max_outings_per_day=2,
        travel_default_slots=1,
        max_deep_work_slots_per_day=16,  # 4 hours
    )
