"""API v1 router - aggregates all routes."""

from fastapi import APIRouter

from app.api.v1.endpoints import (
    tasks,
    events,
    locations,
    scheduling_rules,
    sports,
    session_types,
    class_schedules,
    schedule,
    planner,
    emergency,
)

api_router = APIRouter()

# CRUD endpoints
api_router.include_router(tasks.router, prefix="/tasks", tags=["tasks"])
api_router.include_router(events.router, prefix="/events", tags=["events"])
api_router.include_router(locations.router, prefix="/locations", tags=["locations"])
api_router.include_router(
    scheduling_rules.router, prefix="/scheduling-rules", tags=["scheduling-rules"]
)
api_router.include_router(sports.router, prefix="/sports", tags=["sports"])
api_router.include_router(session_types.router, prefix="/session-types", tags=["session-types"])
api_router.include_router(class_schedules.router, prefix="/class-schedules", tags=["class-schedules"])

# Schedule endpoints
api_router.include_router(schedule.router, prefix="/schedule", tags=["schedule"])
api_router.include_router(planner.router, prefix="/planner", tags=["planner"])
api_router.include_router(emergency.router, prefix="/emergency", tags=["emergency"])
