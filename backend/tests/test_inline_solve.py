"""Tests for the inline solve endpoint."""

from datetime import datetime, timedelta

import pytest
from fastapi.testclient import TestClient

from app.main import app


client = TestClient(app)


class TestInlineSolve:
    """Tests for POST /planner/solve-inline."""

    def get_monday(self) -> datetime:
        """Get the Monday of the current week."""
        today = datetime.utcnow()
        days_since_monday = today.weekday()
        return (today - timedelta(days=days_since_monday)).replace(
            hour=0, minute=0, second=0, microsecond=0
        )

    def test_solve_inline_empty_tasks(self):
        """Test solving with no tasks returns success."""
        week_start = self.get_monday()

        response = client.post(
            "/api/v1/planner/solve-inline",
            json={
                "week_start": week_start.isoformat(),
                "tasks": [],
                "events": [],
                "locations": [],
                "travel_times": [],
                "settings": {
                    "sleep_weekday_start": "00:30",
                    "sleep_weekday_end": "08:30",
                    "sleep_weekend_start": "00:30",
                    "sleep_weekend_end": "08:30",
                    "morning_routine_minutes": 60,
                    "evening_routine_minutes": 60,
                    "max_outings_per_day": 2,
                    "travel_default_minutes": 15,
                    "max_deep_work_minutes_per_day": 240,
                    "stability_weight": 100,
                    "w_unscheduled": 10000,
                    "w_deadline_late": 1000,
                    "w_priority_bonus": 100,
                    "w_outing_used": 50,
                    "w_preference_violation": 25,
                },
            },
        )

        assert response.status_code == 200
        data = response.json()
        assert data["status"] in ("optimal", "feasible")
        assert data["scheduled_items"] == []
        assert data["unscheduled_tasks"] == []

    def test_solve_inline_with_tasks(self):
        """Test solving with tasks schedules them."""
        week_start = self.get_monday()

        response = client.post(
            "/api/v1/planner/solve-inline",
            json={
                "week_start": week_start.isoformat(),
                "tasks": [
                    {
                        "id": "task-1",
                        "title": "Test Task 1",
                        "duration_minutes": 30,
                        "priority": 3,
                        "task_type": "general",
                        "due_date": None,
                        "location_id": None,
                        "time_of_day_preference": "any",
                        "is_flexible": True,
                        "must_start_after": None,
                        "must_end_before": None,
                        "can_be_split": False,
                        "min_session_minutes": None,
                        "frequency_type": "once",
                        "frequency_count": 1,
                    },
                    {
                        "id": "task-2",
                        "title": "Test Task 2",
                        "duration_minutes": 60,
                        "priority": 5,
                        "task_type": "deep_work",
                        "due_date": None,
                        "location_id": None,
                        "time_of_day_preference": "morning",
                        "is_flexible": True,
                        "must_start_after": None,
                        "must_end_before": None,
                        "can_be_split": False,
                        "min_session_minutes": None,
                        "frequency_type": "once",
                        "frequency_count": 1,
                    },
                ],
                "events": [],
                "locations": [],
                "travel_times": [],
                "settings": {
                    "sleep_weekday_start": "00:30",
                    "sleep_weekday_end": "08:30",
                    "sleep_weekend_start": "00:30",
                    "sleep_weekend_end": "08:30",
                    "morning_routine_minutes": 60,
                    "evening_routine_minutes": 60,
                    "max_outings_per_day": 2,
                    "travel_default_minutes": 15,
                    "max_deep_work_minutes_per_day": 240,
                    "stability_weight": 100,
                    "w_unscheduled": 10000,
                    "w_deadline_late": 1000,
                    "w_priority_bonus": 100,
                    "w_outing_used": 50,
                    "w_preference_violation": 25,
                },
            },
        )

        assert response.status_code == 200
        data = response.json()
        assert data["status"] in ("optimal", "feasible")
        assert len(data["scheduled_items"]) == 2
        assert data["unscheduled_tasks"] == []

        # Verify scheduled items have correct task IDs
        scheduled_ids = {item["task_id"] for item in data["scheduled_items"]}
        assert scheduled_ids == {"task-1", "task-2"}

    def test_solve_inline_respects_fixed_events(self):
        """Test that fixed events block time slots."""
        week_start = self.get_monday()
        event_start = week_start + timedelta(hours=10)
        event_end = week_start + timedelta(hours=12)

        response = client.post(
            "/api/v1/planner/solve-inline",
            json={
                "week_start": week_start.isoformat(),
                "tasks": [
                    {
                        "id": "task-1",
                        "title": "Morning Task",
                        "duration_minutes": 60,
                        "priority": 3,
                        "task_type": "general",
                        "due_date": None,
                        "location_id": None,
                        "time_of_day_preference": "any",
                        "is_flexible": True,
                        "must_start_after": None,
                        "must_end_before": None,
                        "can_be_split": False,
                        "min_session_minutes": None,
                        "frequency_type": "once",
                        "frequency_count": 1,
                    },
                ],
                "events": [
                    {
                        "id": "event-1",
                        "title": "Meeting",
                        "starts_at": event_start.isoformat(),
                        "ends_at": event_end.isoformat(),
                    }
                ],
                "locations": [],
                "travel_times": [],
                "settings": {
                    "sleep_weekday_start": "00:30",
                    "sleep_weekday_end": "08:30",
                    "sleep_weekend_start": "00:30",
                    "sleep_weekend_end": "08:30",
                    "morning_routine_minutes": 60,
                    "evening_routine_minutes": 60,
                    "max_outings_per_day": 2,
                    "travel_default_minutes": 15,
                    "max_deep_work_minutes_per_day": 240,
                    "stability_weight": 100,
                    "w_unscheduled": 10000,
                    "w_deadline_late": 1000,
                    "w_priority_bonus": 100,
                    "w_outing_used": 50,
                    "w_preference_violation": 25,
                },
            },
        )

        assert response.status_code == 200
        data = response.json()
        assert data["status"] in ("optimal", "feasible")
        assert len(data["scheduled_items"]) == 1

        # Task should not overlap with the event (10:00-12:00)
        scheduled = data["scheduled_items"][0]
        task_start = datetime.fromisoformat(scheduled["scheduled_start"].replace("Z", "+00:00"))
        task_end = datetime.fromisoformat(scheduled["scheduled_end"].replace("Z", "+00:00"))

        # Either ends before event or starts after event
        event_start_utc = event_start.replace(tzinfo=task_start.tzinfo)
        event_end_utc = event_end.replace(tzinfo=task_end.tzinfo)

        no_overlap = task_end <= event_start_utc or task_start >= event_end_utc
        assert no_overlap, f"Task {task_start}-{task_end} overlaps with event {event_start_utc}-{event_end_utc}"

    def test_solve_inline_with_default_settings(self):
        """Test that default settings work when not all settings are provided."""
        week_start = self.get_monday()

        response = client.post(
            "/api/v1/planner/solve-inline",
            json={
                "week_start": week_start.isoformat(),
                "tasks": [
                    {
                        "id": "task-1",
                        "title": "Simple Task",
                        "duration_minutes": 30,
                        "priority": 3,
                        "task_type": "general",
                        "is_flexible": True,
                        "time_of_day_preference": "any",
                        "frequency_type": "once",
                        "frequency_count": 1,
                    },
                ],
            },
        )

        assert response.status_code == 200
        data = response.json()
        assert data["status"] in ("optimal", "feasible")
