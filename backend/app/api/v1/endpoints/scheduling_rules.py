"""Scheduling rules CRUD endpoints."""

from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.deps import get_db
from app.api.v1.schemas.scheduling_rule import (
    SchedulingRuleCreate, SchedulingRuleUpdate, SchedulingRuleResponse,
)
from app.models.scheduling_rule import SchedulingRule
from app.planner.triggers import mark_all_dirty

router = APIRouter()


@router.get("", response_model=list[SchedulingRuleResponse])
async def list_scheduling_rules(
    rule_type: Optional[str] = Query(None),
    is_active: Optional[bool] = Query(None),
    limit: int = Query(100, le=500),
    offset: int = Query(0),
    db: AsyncSession = Depends(get_db),
):
    """List scheduling rules with optional filtering."""
    query = select(SchedulingRule)

    if rule_type:
        query = query.where(SchedulingRule.rule_type == rule_type)
    if is_active is not None:
        query = query.where(SchedulingRule.is_active == is_active)

    query = query.order_by(SchedulingRule.priority.desc(), SchedulingRule.sort_index).offset(offset).limit(limit)
    result = await db.execute(query)
    return result.scalars().all()


@router.get("/{rule_id}", response_model=SchedulingRuleResponse)
async def get_scheduling_rule(rule_id: str, db: AsyncSession = Depends(get_db)):
    """Get a scheduling rule by ID."""
    result = await db.execute(select(SchedulingRule).where(SchedulingRule.id == rule_id))
    rule = result.scalar_one_or_none()
    if not rule:
        raise HTTPException(status_code=404, detail="Scheduling rule not found")
    return rule


@router.post("", response_model=SchedulingRuleResponse, status_code=201)
async def create_scheduling_rule(
    rule_in: SchedulingRuleCreate,
    db: AsyncSession = Depends(get_db),
):
    """Create a new scheduling rule."""
    rule = SchedulingRule(
        name=rule_in.name,
        description=rule_in.description,
        rule_type=rule_in.rule_type,
        is_active=rule_in.is_active,
        priority=rule_in.priority,
        config=rule_in.config,
        sort_index=rule_in.sort_index,
        created_at=datetime.utcnow(),
        updated_at=datetime.utcnow(),
    )
    db.add(rule)
    await db.flush()

    # Rules affect all weeks
    await mark_all_dirty(db, reason="rule_created")

    return rule


@router.put("/{rule_id}", response_model=SchedulingRuleResponse)
async def update_scheduling_rule(
    rule_id: str,
    rule_in: SchedulingRuleUpdate,
    db: AsyncSession = Depends(get_db),
):
    """Update a scheduling rule."""
    result = await db.execute(select(SchedulingRule).where(SchedulingRule.id == rule_id))
    rule = result.scalar_one_or_none()
    if not rule:
        raise HTTPException(status_code=404, detail="Scheduling rule not found")

    update_data = rule_in.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(rule, field, value)

    rule.updated_at = datetime.utcnow()

    # Rules affect all weeks
    await mark_all_dirty(db, reason="rule_updated")

    return rule


@router.delete("/{rule_id}", status_code=204)
async def delete_scheduling_rule(rule_id: str, db: AsyncSession = Depends(get_db)):
    """Delete a scheduling rule."""
    result = await db.execute(select(SchedulingRule).where(SchedulingRule.id == rule_id))
    rule = result.scalar_one_or_none()
    if not rule:
        raise HTTPException(status_code=404, detail="Scheduling rule not found")

    # Rules affect all weeks
    await mark_all_dirty(db, reason="rule_deleted")

    await db.delete(rule)
