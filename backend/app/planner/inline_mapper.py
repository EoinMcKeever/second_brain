"""Inline mapper for converting request data to solver inputs (no database)."""

from datetime import datetime, time, timedelta
from typing import Optional

from app.api.v1.schemas.schedule import (
    InlineTaskData,
    InlineEventData,
    InlineTravelTimeData,
    InlineUserSettings,
)
from app.planner.types import (
    TaskSpec,
    FixedEvent,
    SleepSchedule,
    UserConstraints,
    OptimizationWeights,
)

# Constants
SLOTS_PER_HOUR = 4  # 15-minute slots
SLOTS_PER_DAY = 24 * SLOTS_PER_HOUR


class InlineSolverMapper:
    """Maps inline request data to solver input format (no database access)."""

    def __init__(self, week_start: datetime):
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

    def hhmm_to_time(self, hhmm: str) -> time:
        """Convert HH:MM string to time object."""
        parts = hhmm.split(":")
        hour = int(parts[0])
        minute = int(parts[1]) if len(parts) > 1 else 0
        return time(hour, minute)

    def map_tasks(self, tasks: list[InlineTaskData]) -> list[TaskSpec]:
        """Convert inline task data to TaskSpec format for the solver."""
        task_specs = []

        for task in tasks:
            # Only include flexible tasks
            if not task.is_flexible:
                continue

            # Calculate deadline slot if due_date exists and is within the week
            deadline_slot = None
            if (
                task.due_date
                and task.due_date >= self.week_start
                and task.due_date < self.week_end
            ):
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
                min_session_slots=(
                    self.duration_to_slots(task.min_session_minutes)
                    if task.min_session_minutes
                    else None
                ),
                frequency_type=task.frequency_type,
                frequency_count=task.frequency_count,
                is_non_negotiable=task.task_type == "non_negotiable",
            )
            task_specs.append(spec)

        return task_specs

    def map_events(self, events: list[InlineEventData]) -> list[FixedEvent]:
        """Convert inline event data to FixedEvent format."""
        fixed_events = []

        for event in events:
            # Only include events within the week
            if event.starts_at < self.week_start or event.starts_at >= self.week_end:
                continue

            start_slot = self.datetime_to_slot(event.starts_at)
            end_slot = self.datetime_to_slot(event.ends_at)
            day = (event.starts_at - self.week_start).days

            fixed_events.append(
                FixedEvent(
                    id=event.id,
                    title=event.title,
                    start_slot=start_slot,
                    end_slot=end_slot,
                    day=day,
                )
            )

        return fixed_events

    def build_travel_matrix(
        self, travel_times: list[InlineTravelTimeData]
    ) -> dict[tuple[str, str], int]:
        """Build a travel time matrix between locations.

        Returns: {(from_id, to_id): travel_slots}
        """
        travel_matrix = {}
        for tt in travel_times:
            slots = self.duration_to_slots(tt.travel_minutes)
            travel_matrix[(tt.from_location_id, tt.to_location_id)] = slots
        return travel_matrix

    def get_user_constraints(self, settings: InlineUserSettings) -> UserConstraints:
        """Convert inline settings to UserConstraints."""
        sleep_schedule = SleepSchedule(
            weekday_start=self.hhmm_to_time(settings.sleep_weekday_start),
            weekday_end=self.hhmm_to_time(settings.sleep_weekday_end),
            weekend_start=self.hhmm_to_time(settings.sleep_weekend_start),
            weekend_end=self.hhmm_to_time(settings.sleep_weekend_end),
        )

        return UserConstraints(
            sleep_schedule=sleep_schedule,
            morning_routine_slots=self.duration_to_slots(
                settings.morning_routine_minutes
            ),
            evening_routine_slots=self.duration_to_slots(
                settings.evening_routine_minutes
            ),
            max_outings_per_day=settings.max_outings_per_day,
            travel_default_slots=self.duration_to_slots(settings.travel_default_minutes),
            max_deep_work_slots_per_day=self.duration_to_slots(
                settings.max_deep_work_minutes_per_day
            ),
        )

    def get_optimization_weights(self, settings: InlineUserSettings) -> OptimizationWeights:
        """Convert inline settings to OptimizationWeights."""
        return OptimizationWeights(
            w_unscheduled=settings.w_unscheduled,
            w_deadline_late=settings.w_deadline_late,
            w_priority_bonus=settings.w_priority_bonus,
            w_outing_used=settings.w_outing_used,
            w_stability=settings.stability_weight,
            w_preference_violation=settings.w_preference_violation,
        )
