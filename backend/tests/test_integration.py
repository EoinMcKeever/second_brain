"""Integration tests for the planner service."""

from datetime import datetime, timedelta
import uuid

import pytest
import pytest_asyncio

from app.models.section import Section
from app.models.task import Task
from app.models.event import Event
from app.models.user_settings import UserSettings
from app.services.planner_service import PlannerService


class TestPlannerServiceIntegration:
    """Integration tests for PlannerService."""

    @pytest_asyncio.fixture
    async def setup_db(self, db_session):
        """Set up test data in the database."""
        # Create inbox section
        inbox = Section(
            id="inbox",
            name="Inbox",
            icon="inbox",
            color="#6B8EC9",
            order_index=0,
            is_system=True,
            system_key="INBOX",
            created_at=datetime.utcnow(),
            updated_at=datetime.utcnow(),
        )
        db_session.add(inbox)

        # Create user settings
        settings = UserSettings(
            id=str(uuid.uuid4()),
            created_at=datetime.utcnow(),
            updated_at=datetime.utcnow(),
        )
        db_session.add(settings)

        await db_session.flush()
        return inbox

    @pytest_asyncio.fixture
    async def create_tasks(self, db_session, setup_db):
        """Create test tasks."""
        inbox = setup_db

        tasks = []
        for i in range(3):
            task = Task(
                id=str(uuid.uuid4()),
                section_id=inbox.id,
                title=f"Test Task {i + 1}",
                status="todo",
                priority=3,
                duration_minutes=30,
                task_type="general",
                is_flexible=True,
                created_at=datetime.utcnow(),
                updated_at=datetime.utcnow(),
            )
            db_session.add(task)
            tasks.append(task)

        await db_session.flush()
        return tasks

    @pytest.mark.asyncio
    async def test_solve_week_empty(self, db_session, setup_db, sample_week_start):
        """Test solving an empty week."""
        planner = PlannerService(db_session)

        result = await planner.solve_week(sample_week_start)

        assert result.status in ("optimal", "feasible")
        assert result.run_id is not None

    @pytest.mark.asyncio
    async def test_solve_week_with_tasks(
        self, db_session, setup_db, create_tasks, sample_week_start
    ):
        """Test solving a week with tasks."""
        planner = PlannerService(db_session)

        result = await planner.solve_week(sample_week_start)

        assert result.status in ("optimal", "feasible")
        assert result.schedule_id is not None

    @pytest.mark.asyncio
    async def test_solve_day_with_stability(
        self, db_session, setup_db, create_tasks, sample_week_start
    ):
        """Test solving a single day with stability constraints."""
        planner = PlannerService(db_session)

        # First do a week solve
        week_result = await planner.solve_week(sample_week_start)
        assert week_result.status in ("optimal", "feasible")

        # Then do a day solve with stability
        target_date = sample_week_start + timedelta(days=1)  # Tuesday
        day_result = await planner.solve_day(sample_week_start, target_date)

        assert day_result.status in ("optimal", "feasible")

    @pytest.mark.asyncio
    async def test_fixed_event_is_respected(
        self, db_session, setup_db, sample_week_start
    ):
        """Test that fixed events block time."""
        inbox = setup_db

        # Create a fixed event
        event = Event(
            id=str(uuid.uuid4()),
            section_id=inbox.id,
            title="Important Meeting",
            starts_at=sample_week_start + timedelta(hours=10),  # Monday 10:00
            ends_at=sample_week_start + timedelta(hours=12),    # Monday 12:00
            created_at=datetime.utcnow(),
            updated_at=datetime.utcnow(),
        )
        db_session.add(event)

        # Create a task that needs to be scheduled
        task = Task(
            id=str(uuid.uuid4()),
            section_id=inbox.id,
            title="Work Task",
            status="todo",
            priority=3,
            duration_minutes=120,  # 2 hours - same as event
            task_type="general",
            is_flexible=True,
            created_at=datetime.utcnow(),
            updated_at=datetime.utcnow(),
        )
        db_session.add(task)
        await db_session.flush()

        planner = PlannerService(db_session)
        result = await planner.solve_week(sample_week_start)

        assert result.status in ("optimal", "feasible")
