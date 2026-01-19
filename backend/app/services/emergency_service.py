"""Emergency service - handles emergency mode operations."""

from datetime import datetime, timedelta
import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from app.models.schedule_block import ScheduleBlock
from app.models.solve_run import SolveRun
from app.planner.triggers import get_week_start, mark_dirty
from app.services.planner_service import PlannerService


class EmergencyService:
    """Service for handling emergency mode operations."""

    def __init__(self, db: AsyncSession):
        self.db = db

    async def end_emergency(
        self,
        started_at: datetime,
        ended_at: datetime,
    ) -> bool:
        """End emergency mode and trigger remaining week solve.

        Creates an emergency block in the schedule and triggers a solve
        for the remaining week.

        Returns True if a solve was triggered, False otherwise.
        """
        # Calculate emergency duration
        duration_minutes = int((ended_at - started_at).total_seconds() / 60)

        # Get the week containing the emergency
        week_start = get_week_start(started_at)

        # Create a solve run for the emergency block
        solve_run = SolveRun(
            id=str(uuid.uuid4()),
            scope="emergency",
            status="feasible",
            week_start=week_start,
            week_end=week_start + timedelta(days=7),
            created_at=datetime.utcnow(),
        )
        self.db.add(solve_run)
        await self.db.flush()

        # Create an emergency block
        day = (started_at - week_start).days
        slot_index = started_at.hour * 4 + started_at.minute // 15

        emergency_block = ScheduleBlock(
            id=str(uuid.uuid4()),
            solve_run_id=solve_run.id,
            task_id=None,
            block_type="emergency",
            scheduled_start=started_at,
            scheduled_end=ended_at,
            location_id=None,
            is_locked=True,
            day_of_week=day,
            slot_index=slot_index,
            meta={
                "duration_minutes": duration_minutes,
                "emergency_started_at": started_at.isoformat(),
                "emergency_ended_at": ended_at.isoformat(),
            },
        )
        self.db.add(emergency_block)

        # Mark the week as dirty
        await mark_dirty(self.db, week_start, reason="emergency_ended")

        # Check if we should trigger a solve
        # Only solve if there's time remaining in the week
        week_end = week_start + timedelta(days=7)
        if ended_at < week_end:
            # Trigger remaining week solve
            planner = PlannerService(self.db)
            await planner.solve_remaining_week(week_start)
            return True

        return False
