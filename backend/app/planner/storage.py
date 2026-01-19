"""Storage for schedule optimization results."""

from datetime import datetime, timedelta
from typing import Optional
import uuid

from sqlalchemy import delete
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.schedule_block import ScheduleBlock
from app.models.solve_run import SolveRun
from app.planner.types import SolverResult, UserConstraints

SLOTS_PER_HOUR = 4
SLOTS_PER_DAY = 24 * SLOTS_PER_HOUR


class ScheduleStorage:
    """Stores optimization results to the database."""

    def __init__(self, db: AsyncSession, week_start: datetime):
        self.db = db
        self.week_start = week_start
        self.week_end = week_start + timedelta(days=7)

    def slot_to_datetime(self, slot: int) -> datetime:
        """Convert a slot index to a datetime."""
        day = slot // SLOTS_PER_DAY
        slot_in_day = slot % SLOTS_PER_DAY
        hour = slot_in_day // SLOTS_PER_HOUR
        minute = (slot_in_day % SLOTS_PER_HOUR) * 15
        return self.week_start + timedelta(days=day, hours=hour, minutes=minute)

    async def save_solve_run(
        self,
        result: SolverResult,
        scope: str,
        target_date: Optional[datetime] = None,
    ) -> SolveRun:
        """Save a solve run and its schedule blocks.

        Returns the created SolveRun.
        """
        # Create solve run
        solve_run = SolveRun(
            id=str(uuid.uuid4()),
            scope=scope,
            status=result.status,
            week_start=self.week_start,
            week_end=self.week_end,
            target_date=target_date,
            optimization_time_ms=result.optimization_time_ms,
            unscheduled_task_ids=result.unscheduled_task_ids if result.unscheduled_task_ids else None,
            constraint_violations=None,  # TODO: Extract from result
            created_at=datetime.utcnow(),
        )
        self.db.add(solve_run)
        await self.db.flush()

        # Only save blocks if solve was successful
        if result.status in ("optimal", "feasible"):
            # Save task blocks
            for task_data in result.scheduled_tasks:
                block = ScheduleBlock(
                    id=str(uuid.uuid4()),
                    solve_run_id=solve_run.id,
                    task_id=task_data["task_id"],
                    block_type="task",
                    scheduled_start=self.slot_to_datetime(task_data["start_slot"]),
                    scheduled_end=self.slot_to_datetime(task_data["end_slot"]),
                    location_id=task_data.get("location_id"),
                    is_locked=False,
                    day_of_week=task_data["day"],
                    slot_index=task_data["slot_index"],
                    meta={
                        "late_by_slots": task_data.get("late_by_slots", 0),
                    } if task_data["task_id"] in [lt["task_id"] for lt in result.late_tasks] else None,
                )
                self.db.add(block)

            # Save sleep blocks
            for sleep_data in result.sleep_blocks:
                block = ScheduleBlock(
                    id=str(uuid.uuid4()),
                    solve_run_id=solve_run.id,
                    task_id=None,
                    block_type="sleep",
                    scheduled_start=self.slot_to_datetime(sleep_data["start_slot"]),
                    scheduled_end=self.slot_to_datetime(sleep_data["end_slot"]),
                    location_id=None,
                    is_locked=True,
                    day_of_week=sleep_data["day"],
                    slot_index=sleep_data["start_slot"] % SLOTS_PER_DAY,
                )
                self.db.add(block)

            # Save routine blocks
            for routine_data in result.routine_blocks:
                block = ScheduleBlock(
                    id=str(uuid.uuid4()),
                    solve_run_id=solve_run.id,
                    task_id=None,
                    block_type="routine",
                    scheduled_start=self.slot_to_datetime(routine_data["start_slot"]),
                    scheduled_end=self.slot_to_datetime(routine_data["end_slot"]),
                    location_id=None,
                    is_locked=True,
                    day_of_week=routine_data["day"],
                    slot_index=routine_data["start_slot"] % SLOTS_PER_DAY,
                    meta={"routine_type": routine_data.get("type", "unknown")},
                )
                self.db.add(block)

            # Save travel blocks
            for travel_data in result.travel_blocks:
                block = ScheduleBlock(
                    id=str(uuid.uuid4()),
                    solve_run_id=solve_run.id,
                    task_id=None,
                    block_type="travel",
                    scheduled_start=self.slot_to_datetime(travel_data["start_slot"]),
                    scheduled_end=self.slot_to_datetime(travel_data["end_slot"]),
                    location_id=travel_data.get("to_loc"),
                    is_locked=False,
                    day_of_week=travel_data["day"],
                    slot_index=travel_data["start_slot"] % SLOTS_PER_DAY,
                    meta={
                        "from_location": travel_data.get("from_loc"),
                        "to_location": travel_data.get("to_loc"),
                    },
                )
                self.db.add(block)

        return solve_run

    async def generate_sleep_blocks(self, constraints: UserConstraints) -> list[dict]:
        """Generate sleep block data for all days in the week."""
        sleep_blocks = []
        sleep = constraints.sleep_schedule

        for day in range(7):
            is_weekend = day >= 5

            if is_weekend:
                sleep_start_hour = sleep.weekend_start.hour
                sleep_start_minute = sleep.weekend_start.minute
                sleep_end_hour = sleep.weekend_end.hour
                sleep_end_minute = sleep.weekend_end.minute
            else:
                sleep_start_hour = sleep.weekday_start.hour
                sleep_start_minute = sleep.weekday_start.minute
                sleep_end_hour = sleep.weekday_end.hour
                sleep_end_minute = sleep.weekday_end.minute

            day_offset = day * SLOTS_PER_DAY

            # Sleep from midnight to wake time
            morning_sleep_end = day_offset + sleep_end_hour * SLOTS_PER_HOUR + sleep_end_minute // 15
            if morning_sleep_end > day_offset:
                sleep_blocks.append({
                    "day": day,
                    "start_slot": day_offset,
                    "end_slot": morning_sleep_end,
                })

            # Sleep from bedtime to midnight (next day start)
            night_sleep_start = day_offset + sleep_start_hour * SLOTS_PER_HOUR + sleep_start_minute // 15
            next_day_start = (day + 1) * SLOTS_PER_DAY
            if night_sleep_start < next_day_start:
                sleep_blocks.append({
                    "day": day,
                    "start_slot": night_sleep_start,
                    "end_slot": next_day_start,
                })

        return sleep_blocks

    async def generate_routine_blocks(self, constraints: UserConstraints) -> list[dict]:
        """Generate routine block data for all days in the week."""
        routine_blocks = []
        sleep = constraints.sleep_schedule

        for day in range(7):
            is_weekend = day >= 5

            if is_weekend:
                sleep_end = sleep.weekend_end.hour * SLOTS_PER_HOUR + sleep.weekend_end.minute // 15
                sleep_start = sleep.weekend_start.hour * SLOTS_PER_HOUR + sleep.weekend_start.minute // 15
            else:
                sleep_end = sleep.weekday_end.hour * SLOTS_PER_HOUR + sleep.weekday_end.minute // 15
                sleep_start = sleep.weekday_start.hour * SLOTS_PER_HOUR + sleep.weekday_start.minute // 15

            day_offset = day * SLOTS_PER_DAY

            # Morning routine
            morning_start = day_offset + sleep_end
            morning_end = morning_start + constraints.morning_routine_slots
            routine_blocks.append({
                "day": day,
                "start_slot": morning_start,
                "end_slot": morning_end,
                "type": "morning",
            })

            # Evening routine
            evening_end = day_offset + sleep_start
            evening_start = evening_end - constraints.evening_routine_slots
            routine_blocks.append({
                "day": day,
                "start_slot": evening_start,
                "end_slot": evening_end,
                "type": "evening",
            })

        return routine_blocks

    async def delete_old_blocks(self, solve_run_id: str) -> None:
        """Delete schedule blocks from a previous solve run."""
        await self.db.execute(
            delete(ScheduleBlock).where(ScheduleBlock.solve_run_id == solve_run_id)
        )
