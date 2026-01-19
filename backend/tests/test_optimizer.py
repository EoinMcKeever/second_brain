"""Tests for the optimizer module."""

import pytest

from app.planner.types import (
    TaskSpec, FixedEvent, UserConstraints, OptimizationWeights, SleepSchedule,
)
from app.planner.optimizer import ScheduleOptimizer


class TestScheduleOptimizer:
    """Tests for ScheduleOptimizer."""

    @pytest.fixture
    def simple_task(self):
        """Create a simple task for testing."""
        return TaskSpec(
            id="task-1",
            title="Test Task",
            duration_slots=4,  # 1 hour
            priority=3,
            task_type="general",
        )

    @pytest.fixture
    def deep_work_task(self):
        """Create a deep work task for testing."""
        return TaskSpec(
            id="task-deep",
            title="Deep Work",
            duration_slots=8,  # 2 hours
            priority=4,
            task_type="deep_work",
            time_of_day_preference="morning",
        )

    @pytest.fixture
    def basic_optimizer(self, simple_task, sample_user_constraints):
        """Create a basic optimizer for testing."""
        weights = OptimizationWeights()

        return ScheduleOptimizer(
            tasks=[simple_task],
            fixed_events=[],
            class_schedules=[],
            travel_matrix={},
            constraints=sample_user_constraints,
            weights=weights,
            time_limit_seconds=10,
        )

    def test_optimizer_creates_model(self, basic_optimizer):
        """Test that optimizer creates a model."""
        assert basic_optimizer.model is not None
        assert basic_optimizer.solver is not None

    def test_empty_schedule_is_feasible(self, sample_user_constraints):
        """Test that an empty schedule is feasible."""
        weights = OptimizationWeights()

        optimizer = ScheduleOptimizer(
            tasks=[],
            fixed_events=[],
            class_schedules=[],
            travel_matrix={},
            constraints=sample_user_constraints,
            weights=weights,
            time_limit_seconds=5,
        )

        result = optimizer.solve()

        assert result.status in ("optimal", "feasible")
        assert len(result.scheduled_tasks) == 0
        assert len(result.unscheduled_task_ids) == 0

    def test_single_task_can_be_scheduled(self, simple_task, sample_user_constraints):
        """Test that a single task can be scheduled."""
        weights = OptimizationWeights()

        optimizer = ScheduleOptimizer(
            tasks=[simple_task],
            fixed_events=[],
            class_schedules=[],
            travel_matrix={},
            constraints=sample_user_constraints,
            weights=weights,
            time_limit_seconds=10,
        )

        result = optimizer.solve()

        assert result.status in ("optimal", "feasible")
        assert len(result.scheduled_tasks) == 1
        assert result.scheduled_tasks[0]["task_id"] == "task-1"

    def test_non_negotiable_task_must_be_scheduled(self, sample_user_constraints):
        """Test that non-negotiable tasks are always scheduled."""
        non_neg_task = TaskSpec(
            id="task-nn",
            title="Non-negotiable",
            duration_slots=4,
            priority=5,
            task_type="non_negotiable",
            is_non_negotiable=True,
        )

        weights = OptimizationWeights()

        optimizer = ScheduleOptimizer(
            tasks=[non_neg_task],
            fixed_events=[],
            class_schedules=[],
            travel_matrix={},
            constraints=sample_user_constraints,
            weights=weights,
            time_limit_seconds=10,
        )

        result = optimizer.solve()

        assert result.status in ("optimal", "feasible")
        assert len(result.scheduled_tasks) == 1
        assert "task-nn" not in result.unscheduled_task_ids

    def test_tasks_do_not_overlap(self, sample_user_constraints):
        """Test that scheduled tasks don't overlap."""
        task1 = TaskSpec(
            id="task-1",
            title="Task 1",
            duration_slots=4,
            priority=3,
            task_type="general",
        )
        task2 = TaskSpec(
            id="task-2",
            title="Task 2",
            duration_slots=4,
            priority=3,
            task_type="general",
        )

        weights = OptimizationWeights()

        optimizer = ScheduleOptimizer(
            tasks=[task1, task2],
            fixed_events=[],
            class_schedules=[],
            travel_matrix={},
            constraints=sample_user_constraints,
            weights=weights,
            time_limit_seconds=10,
        )

        result = optimizer.solve()

        if result.status in ("optimal", "feasible") and len(result.scheduled_tasks) == 2:
            t1 = result.scheduled_tasks[0]
            t2 = result.scheduled_tasks[1]

            # Check no overlap: one ends before the other starts
            assert (t1["end_slot"] <= t2["start_slot"]) or (t2["end_slot"] <= t1["start_slot"])

    def test_fixed_event_blocks_time(self, simple_task, sample_user_constraints):
        """Test that fixed events block time slots."""
        # Create a fixed event that takes up a large chunk of time
        fixed_event = FixedEvent(
            id="event-1",
            title="All Day Event",
            start_slot=36,  # 09:00
            end_slot=68,    # 17:00
            day=0,
        )

        weights = OptimizationWeights()

        optimizer = ScheduleOptimizer(
            tasks=[simple_task],
            fixed_events=[fixed_event],
            class_schedules=[],
            travel_matrix={},
            constraints=sample_user_constraints,
            weights=weights,
            time_limit_seconds=10,
        )

        result = optimizer.solve()

        if result.status in ("optimal", "feasible") and len(result.scheduled_tasks) == 1:
            scheduled = result.scheduled_tasks[0]
            # Task should not overlap with event
            assert (scheduled["end_slot"] <= 36) or (scheduled["start_slot"] >= 68) or (scheduled["day"] != 0)
