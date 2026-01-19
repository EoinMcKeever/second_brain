"""Schedule endpoints - GET schedule blocks."""

from datetime import datetime, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select, and_
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.deps import get_db
from app.api.v1.schemas.schedule import (
    ScheduleBlockResponse, ScheduleOptimizationResult, ScheduledItem, ConstraintViolation,
)
from app.models.schedule_block import ScheduleBlock
from app.models.solve_run import SolveRun

router = APIRouter()


@router.get("", response_model=ScheduleOptimizationResult)
async def get_schedule(
    week_start: datetime = Query(..., description="Start of the week (Monday)"),
    db: AsyncSession = Depends(get_db),
):
    """Get schedule for a specific week.

    Returns the most recent successful solve for the given week.
    """
    # Calculate week end (Sunday 23:59:59)
    week_end = week_start + timedelta(days=7) - timedelta(seconds=1)

    # Get the most recent successful solve run for this week
    result = await db.execute(
        select(SolveRun)
        .where(
            and_(
                SolveRun.week_start == week_start,
                SolveRun.status.in_(["optimal", "feasible"]),
            )
        )
        .order_by(SolveRun.created_at.desc())
        .limit(1)
    )
    solve_run = result.scalar_one_or_none()

    if not solve_run:
        # Return empty schedule if no solve exists
        return ScheduleOptimizationResult(
            id="none",
            generated_at=datetime.utcnow(),
            start_date=week_start,
            end_date=week_end,
            status="pending",
            scheduled_items=[],
            unscheduled_tasks=[],
            constraint_violations=[],
            optimization_time_ms=0,
        )

    # Get schedule blocks for this solve run
    blocks_result = await db.execute(
        select(ScheduleBlock)
        .where(ScheduleBlock.solve_run_id == solve_run.id)
        .order_by(ScheduleBlock.scheduled_start)
    )
    blocks = blocks_result.scalars().all()

    # Convert to scheduled items (only task blocks)
    scheduled_items = [
        ScheduledItem(
            task_id=block.task_id,
            scheduled_start=block.scheduled_start,
            scheduled_end=block.scheduled_end,
            location_id=block.location_id,
            is_locked=block.is_locked,
        )
        for block in blocks
        if block.task_id is not None
    ]

    # Convert constraint violations
    violations = []
    if solve_run.constraint_violations:
        violations = [
            ConstraintViolation(**v) for v in solve_run.constraint_violations
        ]

    return ScheduleOptimizationResult(
        id=solve_run.id,
        generated_at=solve_run.created_at,
        start_date=week_start,
        end_date=week_end,
        status=solve_run.status,
        scheduled_items=scheduled_items,
        unscheduled_tasks=solve_run.unscheduled_task_ids or [],
        constraint_violations=violations,
        optimization_time_ms=solve_run.optimization_time_ms or 0,
    )


@router.get("/blocks", response_model=list[ScheduleBlockResponse])
async def get_schedule_blocks(
    week_start: datetime = Query(..., description="Start of the week"),
    include_non_task: bool = Query(True, description="Include non-task blocks (sleep, travel, etc.)"),
    db: AsyncSession = Depends(get_db),
):
    """Get all schedule blocks for a specific week (including non-task blocks)."""
    # Get the most recent successful solve run for this week
    result = await db.execute(
        select(SolveRun)
        .where(
            and_(
                SolveRun.week_start == week_start,
                SolveRun.status.in_(["optimal", "feasible"]),
            )
        )
        .order_by(SolveRun.created_at.desc())
        .limit(1)
    )
    solve_run = result.scalar_one_or_none()

    if not solve_run:
        return []

    # Get schedule blocks
    query = select(ScheduleBlock).where(ScheduleBlock.solve_run_id == solve_run.id)

    if not include_non_task:
        query = query.where(ScheduleBlock.task_id.isnot(None))

    query = query.order_by(ScheduleBlock.scheduled_start)
    blocks_result = await db.execute(query)

    return blocks_result.scalars().all()
