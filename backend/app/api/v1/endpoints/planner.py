"""Planner endpoints - solve triggers."""

from datetime import datetime
import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.deps import get_db
from app.api.v1.schemas.schedule import (
    SolveRequest,
    SolveResponse,
    DirtyWeekResponse,
    InlineSolveRequest,
    InlineSolveResponse,
    ScheduledItem,
    ConstraintViolation,
)
from app.config import get_settings
from app.models.dirty_flag import DirtyFlag
from app.models.solve_run import SolveRun
from app.planner.inline_mapper import InlineSolverMapper
from app.planner.optimizer import ScheduleOptimizer
from app.services.planner_service import PlannerService

settings = get_settings()

router = APIRouter()


@router.post("/solve", response_model=SolveResponse)
async def solve_schedule(
    request: SolveRequest,
    db: AsyncSession = Depends(get_db),
):
    """Trigger a schedule solve for the specified scope.

    This is an explicit solve trigger - CRUD operations do NOT trigger solves.
    """
    planner = PlannerService(db)

    try:
        if request.scope == "week":
            result = await planner.solve_week(request.week_start)
        elif request.scope == "day":
            if not request.target_date:
                raise HTTPException(status_code=400, detail="target_date required for day scope")
            result = await planner.solve_day(request.week_start, request.target_date)
        elif request.scope == "remaining":
            result = await planner.solve_remaining_week(request.week_start)
        else:
            raise HTTPException(status_code=400, detail=f"Unknown scope: {request.scope}")

        return result
    except Exception as e:
        return SolveResponse(
            run_id="error",
            status="error",
            error_message=str(e),
        )


@router.get("/status/{run_id}", response_model=SolveResponse)
async def get_solve_status(run_id: str, db: AsyncSession = Depends(get_db)):
    """Get the status of a solve run."""
    result = await db.execute(select(SolveRun).where(SolveRun.id == run_id))
    solve_run = result.scalar_one_or_none()

    if not solve_run:
        raise HTTPException(status_code=404, detail="Solve run not found")

    return SolveResponse(
        run_id=solve_run.id,
        status=solve_run.status,
        schedule_id=solve_run.id if solve_run.status in ["optimal", "feasible"] else None,
        optimization_time_ms=solve_run.optimization_time_ms,
        error_message=solve_run.error_message,
    )


@router.get("/dirty", response_model=list[DirtyWeekResponse])
async def get_dirty_weeks(db: AsyncSession = Depends(get_db)):
    """Get list of weeks that need re-solving."""
    result = await db.execute(
        select(DirtyFlag)
        .where(DirtyFlag.is_dirty == True)
        .order_by(DirtyFlag.week_start)
    )
    dirty_flags = result.scalars().all()

    return [
        DirtyWeekResponse(
            week_start=flag.week_start,
            is_dirty=flag.is_dirty,
            dirty_reason=flag.dirty_reason,
            last_solve_at=flag.last_solve_at,
        )
        for flag in dirty_flags
    ]


@router.post("/solve-inline", response_model=InlineSolveResponse)
async def solve_inline(request: InlineSolveRequest):
    """Stateless inline solve - accepts all data in request, returns schedule.

    This endpoint is designed for the "optimize-only" frontend mode where:
    - Frontend is the source of truth for tasks/events
    - No database persistence on backend
    - Just runs OR-Tools optimizer and returns results

    Use this when you want to get scheduled times for tasks without
    syncing data to the backend.
    """
    try:
        # Normalize week_start to Monday midnight
        week_start = request.week_start.replace(hour=0, minute=0, second=0, microsecond=0)

        # Create inline mapper
        mapper = InlineSolverMapper(week_start)

        # Map request data to solver inputs
        tasks = mapper.map_tasks(request.tasks)
        fixed_events = mapper.map_events(request.events)
        travel_matrix = mapper.build_travel_matrix(request.travel_times)
        constraints = mapper.get_user_constraints(request.settings)
        weights = mapper.get_optimization_weights(request.settings)

        # Create and run optimizer
        optimizer = ScheduleOptimizer(
            tasks=tasks,
            fixed_events=fixed_events,
            class_schedules=[],  # Not supported in inline mode
            travel_matrix=travel_matrix,
            constraints=constraints,
            weights=weights,
            prev_placements=None,  # No stability for inline solve
            time_limit_seconds=settings.solver_time_limit_seconds,
        )

        result = optimizer.solve()

        # Convert scheduled tasks to ScheduledItem format
        scheduled_items = []
        for scheduled in result.scheduled_tasks:
            start_dt = mapper.slot_to_datetime(scheduled["start_slot"])
            end_dt = mapper.slot_to_datetime(scheduled["end_slot"])

            scheduled_items.append(
                ScheduledItem(
                    task_id=scheduled["task_id"],
                    routine_id=None,
                    scheduled_start=start_dt,
                    scheduled_end=end_dt,
                    location_id=scheduled.get("location_id"),
                    is_locked=False,
                )
            )

        # Build constraint violations (if any late tasks)
        violations = []
        for late in result.late_tasks:
            violations.append(
                ConstraintViolation(
                    rule_id="deadline",
                    rule_name="Deadline",
                    severity="warning",
                    message=f"Task scheduled {late.get('late_by_slots', 0) * 15} minutes after deadline",
                    affected_task_ids=[late["task_id"]],
                )
            )

        return InlineSolveResponse(
            id=str(uuid.uuid4()),
            generated_at=datetime.utcnow(),
            status=result.status,
            scheduled_items=scheduled_items,
            unscheduled_tasks=result.unscheduled_task_ids,
            constraint_violations=violations,
            optimization_time_ms=result.optimization_time_ms,
        )

    except Exception as e:
        # Return error response
        return InlineSolveResponse(
            id=str(uuid.uuid4()),
            generated_at=datetime.utcnow(),
            status="error",
            scheduled_items=[],
            unscheduled_tasks=[t.id for t in request.tasks],
            constraint_violations=[
                ConstraintViolation(
                    rule_id="error",
                    rule_name="Solver Error",
                    severity="error",
                    message=str(e),
                    affected_task_ids=[],
                )
            ],
            optimization_time_ms=0,
        )
