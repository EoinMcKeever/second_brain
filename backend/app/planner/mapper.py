"""Mapper for converting database models to solver inputs."""

from datetime import datetime, time, timedelta
from typing import Optional

from sqlalchemy import select, and_
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.task import Task
from app.models.event import Event
from app.models.location import LocationTravelTime
from app.models.class_schedule import ClassSchedule
from app.models.schedule_block import ScheduleBlock
from app.models.solve_run import SolveRun
from app.models.user_settings import UserSettings
from app.planner.types import (
    TaskSpec, FixedEvent, FlexFixedStartEvent, PrevPlacement,
    SleepSchedule, UserConstraints, OptimizationWeights,
)

# Constants
SLOTS_PER_HOUR = 4  # 15-minute slots
SLOTS_PER_DAY = 24 * SLOTS_PER_HOUR


class SolverMapper:
    """Maps database models to solver input format."""

    def __init__(self, db: AsyncSession, week_start: datetime):
        self.db = db
        self.week_start = week_start
        self.week_end = week_start + timedelta(days=7)

    def time_to_slot(self, t: time) -> int:
        """Convert a time to a slot index within a day."""
        return t.hour * SLOTS_PER_HOUR + t.minute // 15

    def datetime_to_slot(self, dt: datetime) -> int:
        """Convert a datetime to a slot index within the week."""
        day = (dt - self.week_start).days
        if day < 0:
            day = 0
        elif day >= 7:
            day = 6
        slot_in_day = dt.hour * SLOTS_PER_HOUR + dt.minute // 15
        return day * SLOTS_PER_DAY + slot_in_day

    def slot_to_datetime(self, slot: int) -> datetime:
        """Convert a slot index to a datetime."""
        day = slot // SLOTS_PER_DAY
        slot_in_day = slot % SLOTS_PER_DAY
        hour = slot_in_day // SLOTS_PER_HOUR
        minute = (slot_in_day % SLOTS_PER_HOUR) * 15
        return self.week_start + timedelta(days=day, hours=hour, minutes=minute)

    def duration_to_slots(self, minutes: int) -> int:
        """Convert duration in minutes to number of slots."""
        return max(1, (minutes + 14) // 15)  # Round up

    def hhmm_to_slot(self, hhmm: str) -> int:
        """Convert HH:MM string to slot index within a day."""
        parts = hhmm.split(":")
        hour = int(parts[0])
        minute = int(parts[1]) if len(parts) > 1 else 0
        return hour * SLOTS_PER_HOUR + minute // 15

    async def map_tasks(self) -> list[TaskSpec]:
        """Convert tasks to TaskSpec format for the solver."""
        # Get all incomplete, non-archived tasks
        result = await self.db.execute(
            select(Task).where(
                and_(
                    Task.status == "todo",
                    Task.is_archived == False,
                    Task.is_flexible == True,  # Only flexible tasks for optimization
                )
            )
        )
        tasks = result.scalars().all()

        task_specs = []
        for task in tasks:
            # Calculate deadline slot if due_date exists
            deadline_slot = None
            if task.due_date and task.due_date >= self.week_start and task.due_date < self.week_end:
                deadline_slot = self.datetime_to_slot(task.due_date)

            # Calculate time constraints
            must_start_after_slot = None
            must_end_before_slot = None

            if task.must_start_after:
                must_start_after_slot = self.hhmm_to_slot(task.must_start_after)

            if task.must_end_before:
                must_end_before_slot = self.hhmm_to_slot(task.must_end_before)

            spec = TaskSpec(
                id=task.id,
                title=task.title,
                duration_slots=self.duration_to_slots(task.duration_minutes),
                priority=task.priority,
                task_type=task.task_type,
                deadline_slot=deadline_slot,
                location_id=task.location_id,
                time_of_day_preference=task.time_of_day_preference,
                is_flexible=task.is_flexible,
                must_start_after_slot=must_start_after_slot,
                must_end_before_slot=must_end_before_slot,
                can_be_split=task.can_be_split,
                min_session_slots=self.duration_to_slots(task.min_session_minutes) if task.min_session_minutes else None,
                frequency_type=task.frequency_type,
                frequency_count=task.frequency_count,
                is_non_negotiable=task.task_type == "non_negotiable",
            )
            task_specs.append(spec)

        return task_specs

    async def map_events(self) -> list[FixedEvent]:
        """Convert events to FixedEvent format."""
        result = await self.db.execute(
            select(Event).where(
                and_(
                    Event.starts_at >= self.week_start,
                    Event.starts_at < self.week_end,
                )
            )
        )
        events = result.scalars().all()

        fixed_events = []
        for event in events:
            start_slot = self.datetime_to_slot(event.starts_at)
            end_slot = self.datetime_to_slot(event.ends_at)
            day = (event.starts_at - self.week_start).days

            fixed_events.append(FixedEvent(
                id=event.id,
                title=event.title,
                start_slot=start_slot,
                end_slot=end_slot,
                day=day,
            ))

        return fixed_events

    async def map_class_schedules(self) -> list[FlexFixedStartEvent]:
        """Convert class schedules to FlexFixedStartEvent format."""
        result = await self.db.execute(
            select(ClassSchedule).where(ClassSchedule.is_active == True)
        )
        classes = result.scalars().all()

        flex_events = []
        for cls in classes:
            start_slot = self.hhmm_to_slot(cls.start_time)
            end_slot = self.hhmm_to_slot(cls.end_time)
            duration_slots = end_slot - start_slot

            flex_events.append(FlexFixedStartEvent(
                id=cls.id,
                session_type_id=cls.session_type_id,
                start_slot=start_slot,
                default_duration_slots=duration_slots,
                day=cls.day_of_week,
                location_id=cls.location_id,
            ))

        return flex_events

    async def build_travel_matrix(self) -> dict[tuple[str, str], int]:
        """Build a travel time matrix between locations.

        Returns: {(from_id, to_id): travel_slots}
        """
        result = await self.db.execute(select(LocationTravelTime))
        travel_times = result.scalars().all()

        travel_matrix = {}
        for tt in travel_times:
            # Convert minutes to slots (round up)
            slots = self.duration_to_slots(tt.travel_minutes)
            travel_matrix[(tt.from_location_id, tt.to_location_id)] = slots

        return travel_matrix

    async def get_previous_schedule(self, target_date: datetime) -> list[PrevPlacement]:
        """Get previous task placements for stability penalty in daily repairs."""
        # Find the most recent solve for this week
        result = await self.db.execute(
            select(SolveRun)
            .where(
                and_(
                    SolveRun.week_start == self.week_start,
                    SolveRun.status.in_(["optimal", "feasible"]),
                )
            )
            .order_by(SolveRun.created_at.desc())
            .limit(1)
        )
        solve_run = result.scalar_one_or_none()

        if not solve_run:
            return []

        # Get schedule blocks from the previous solve
        blocks_result = await self.db.execute(
            select(ScheduleBlock)
            .where(
                and_(
                    ScheduleBlock.solve_run_id == solve_run.id,
                    ScheduleBlock.task_id.isnot(None),
                )
            )
        )
        blocks = blocks_result.scalars().all()

        placements = []
        for block in blocks:
            placements.append(PrevPlacement(
                task_id=block.task_id,
                day=block.day_of_week,
                slot_index=block.slot_index,
            ))

        return placements

    async def get_user_constraints(self) -> UserConstraints:
        """Get user constraints from settings."""
        result = await self.db.execute(select(UserSettings).limit(1))
        settings = result.scalar_one_or_none()

        if settings:
            sleep_schedule = SleepSchedule(
                weekday_start=settings.sleep_weekday_start,
                weekday_end=settings.sleep_weekday_end,
                weekend_start=settings.sleep_weekend_start,
                weekend_end=settings.sleep_weekend_end,
            )
            return UserConstraints(
                sleep_schedule=sleep_schedule,
                morning_routine_slots=self.duration_to_slots(settings.morning_routine_minutes),
                evening_routine_slots=self.duration_to_slots(settings.evening_routine_minutes),
                max_outings_per_day=settings.max_outings_per_day,
                travel_default_slots=self.duration_to_slots(settings.travel_default_minutes),
                max_deep_work_slots_per_day=self.duration_to_slots(settings.max_deep_work_minutes_per_day),
            )
        else:
            # Return defaults
            return UserConstraints(
                sleep_schedule=SleepSchedule(
                    weekday_start=time(0, 30),
                    weekday_end=time(8, 30),
                    weekend_start=time(0, 30),
                    weekend_end=time(8, 30),
                ),
                morning_routine_slots=4,  # 1 hour
                evening_routine_slots=4,
                max_outings_per_day=2,
                travel_default_slots=1,
                max_deep_work_slots_per_day=16,
            )

    async def get_optimization_weights(self) -> OptimizationWeights:
        """Get optimization weights from settings."""
        result = await self.db.execute(select(UserSettings).limit(1))
        settings = result.scalar_one_or_none()

        if settings and settings.weights:
            weights = settings.weights
            return OptimizationWeights(
                w_unscheduled=weights.get("w_unscheduled", 10000),
                w_deadline_late=weights.get("w_deadline_late", 1000),
                w_priority_bonus=weights.get("w_priority_bonus", 100),
                w_outing_used=weights.get("w_outing_used", 50),
                w_stability=settings.stability_weight,
                w_preference_violation=weights.get("w_preference_violation", 25),
            )
        else:
            return OptimizationWeights()
