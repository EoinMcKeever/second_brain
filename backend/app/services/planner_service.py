"""Planner service - orchestrates schedule optimization."""

from datetime import datetime, timedelta
from typing import Optional

from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.schemas.schedule import SolveResponse
from app.config import get_settings
from app.planner.mapper import SolverMapper
from app.planner.optimizer import ScheduleOptimizer
from app.planner.storage import ScheduleStorage
from app.planner.triggers import clear_dirty

settings = get_settings()


class PlannerService:
    """Service for orchestrating schedule optimization."""

    def __init__(self, db: AsyncSession):
        self.db = db

    async def solve_week(self, week_start: datetime) -> SolveResponse:
        """Solve the schedule for an entire week.

        This is a full week solve - no stability constraints from previous runs.
        """
        # Normalize week_start to Monday midnight
        week_start = week_start.replace(hour=0, minute=0, second=0, microsecond=0)

        # Create mapper and storage
        mapper = SolverMapper(self.db, week_start)
        storage = ScheduleStorage(self.db, week_start)

        # Map database models to solver inputs
        tasks = await mapper.map_tasks()
        fixed_events = await mapper.map_events()
        class_schedules = await mapper.map_class_schedules()
        travel_matrix = await mapper.build_travel_matrix()
        constraints = await mapper.get_user_constraints()
        weights = await mapper.get_optimization_weights()

        # Create and run optimizer
        optimizer = ScheduleOptimizer(
            tasks=tasks,
            fixed_events=fixed_events,
            class_schedules=class_schedules,
            travel_matrix=travel_matrix,
            constraints=constraints,
            weights=weights,
            prev_placements=None,  # No stability for full week solve
            time_limit_seconds=settings.solver_time_limit_seconds,
        )

        result = optimizer.solve()

        # Add sleep and routine blocks to result
        result.sleep_blocks = await storage.generate_sleep_blocks(constraints)
        result.routine_blocks = await storage.generate_routine_blocks(constraints)

        # Save to database
        solve_run = await storage.save_solve_run(result, scope="week")

        # Clear dirty flag if successful
        if result.status in ("optimal", "feasible"):
            await clear_dirty(self.db, week_start)

        return SolveResponse(
            run_id=solve_run.id,
            status=result.status,
            schedule_id=solve_run.id if result.status in ("optimal", "feasible") else None,
            optimization_time_ms=result.optimization_time_ms,
        )

    async def solve_day(
        self,
        week_start: datetime,
        target_date: datetime,
    ) -> SolveResponse:
        """Solve the schedule for a single day with stability constraints.

        Uses the previous schedule to minimize changes (stability penalty).
        This is a "repair" operation - tries to keep most tasks in place.
        """
        # Normalize dates
        week_start = week_start.replace(hour=0, minute=0, second=0, microsecond=0)
        target_date = target_date.replace(hour=0, minute=0, second=0, microsecond=0)

        # Create mapper and storage
        mapper = SolverMapper(self.db, week_start)
        storage = ScheduleStorage(self.db, week_start)

        # Get previous placements for stability
        prev_placements = await mapper.get_previous_schedule(target_date)

        # Map database models to solver inputs
        tasks = await mapper.map_tasks()
        fixed_events = await mapper.map_events()
        class_schedules = await mapper.map_class_schedules()
        travel_matrix = await mapper.build_travel_matrix()
        constraints = await mapper.get_user_constraints()
        weights = await mapper.get_optimization_weights()

        # Create and run optimizer with stability constraints
        optimizer = ScheduleOptimizer(
            tasks=tasks,
            fixed_events=fixed_events,
            class_schedules=class_schedules,
            travel_matrix=travel_matrix,
            constraints=constraints,
            weights=weights,
            prev_placements=prev_placements,
            time_limit_seconds=settings.solver_time_limit_seconds,
        )

        result = optimizer.solve()

        # Add sleep and routine blocks to result
        result.sleep_blocks = await storage.generate_sleep_blocks(constraints)
        result.routine_blocks = await storage.generate_routine_blocks(constraints)

        # Save to database
        solve_run = await storage.save_solve_run(result, scope="day", target_date=target_date)

        return SolveResponse(
            run_id=solve_run.id,
            status=result.status,
            schedule_id=solve_run.id if result.status in ("optimal", "feasible") else None,
            optimization_time_ms=result.optimization_time_ms,
        )

    async def solve_remaining_week(self, week_start: datetime) -> SolveResponse:
        """Solve the remaining days of the week from now.

        This is typically called after emergency mode ends.
        Uses stability constraints for all scheduled tasks.
        """
        now = datetime.utcnow()
        week_start = week_start.replace(hour=0, minute=0, second=0, microsecond=0)

        # If we're past this week, nothing to solve
        week_end = week_start + timedelta(days=7)
        if now >= week_end:
            return SolveResponse(
                run_id="none",
                status="infeasible",
                error_message="Week has already passed",
            )

        # Create mapper and storage
        mapper = SolverMapper(self.db, week_start)
        storage = ScheduleStorage(self.db, week_start)

        # Get previous placements for stability
        prev_placements = await mapper.get_previous_schedule(now)

        # Map database models to solver inputs
        tasks = await mapper.map_tasks()
        fixed_events = await mapper.map_events()
        class_schedules = await mapper.map_class_schedules()
        travel_matrix = await mapper.build_travel_matrix()
        constraints = await mapper.get_user_constraints()
        weights = await mapper.get_optimization_weights()

        # Create and run optimizer
        optimizer = ScheduleOptimizer(
            tasks=tasks,
            fixed_events=fixed_events,
            class_schedules=class_schedules,
            travel_matrix=travel_matrix,
            constraints=constraints,
            weights=weights,
            prev_placements=prev_placements,
            time_limit_seconds=settings.solver_time_limit_seconds,
        )

        result = optimizer.solve()

        # Add sleep and routine blocks to result
        result.sleep_blocks = await storage.generate_sleep_blocks(constraints)
        result.routine_blocks = await storage.generate_routine_blocks(constraints)

        # Save to database
        solve_run = await storage.save_solve_run(result, scope="remaining", target_date=now)

        # Clear dirty flag if successful
        if result.status in ("optimal", "feasible"):
            await clear_dirty(self.db, week_start)

        return SolveResponse(
            run_id=solve_run.id,
            status=result.status,
            schedule_id=solve_run.id if result.status in ("optimal", "feasible") else None,
            optimization_time_ms=result.optimization_time_ms,
        )
