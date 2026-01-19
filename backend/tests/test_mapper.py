"""Tests for the mapper module."""

from datetime import datetime, time

import pytest

from app.planner.mapper import SolverMapper


class TestSolverMapper:
    """Tests for SolverMapper."""

    def test_time_to_slot(self, sample_week_start, db_session):
        """Test converting time to slot index."""
        # Note: SolverMapper is async, so we need to test individual methods
        mapper = SolverMapper.__new__(SolverMapper)
        mapper.week_start = sample_week_start

        # 00:00 -> slot 0
        assert mapper.time_to_slot(time(0, 0)) == 0

        # 08:30 -> slot 34 (8*4 + 2)
        assert mapper.time_to_slot(time(8, 30)) == 34

        # 12:00 -> slot 48
        assert mapper.time_to_slot(time(12, 0)) == 48

        # 23:45 -> slot 95
        assert mapper.time_to_slot(time(23, 45)) == 95

    def test_duration_to_slots(self, sample_week_start):
        """Test converting duration in minutes to slots."""
        mapper = SolverMapper.__new__(SolverMapper)
        mapper.week_start = sample_week_start

        # 15 min -> 1 slot
        assert mapper.duration_to_slots(15) == 1

        # 30 min -> 2 slots
        assert mapper.duration_to_slots(30) == 2

        # 60 min -> 4 slots
        assert mapper.duration_to_slots(60) == 4

        # 90 min -> 6 slots
        assert mapper.duration_to_slots(90) == 6

        # 7 min -> 1 slot (rounds up)
        assert mapper.duration_to_slots(7) == 1

        # 20 min -> 2 slots (rounds up)
        assert mapper.duration_to_slots(20) == 2

    def test_hhmm_to_slot(self, sample_week_start):
        """Test converting HH:MM string to slot."""
        mapper = SolverMapper.__new__(SolverMapper)
        mapper.week_start = sample_week_start

        assert mapper.hhmm_to_slot("00:00") == 0
        assert mapper.hhmm_to_slot("08:30") == 34
        assert mapper.hhmm_to_slot("12:00") == 48
        assert mapper.hhmm_to_slot("17:15") == 69

    def test_datetime_to_slot(self, sample_week_start):
        """Test converting datetime to week slot."""
        mapper = SolverMapper.__new__(SolverMapper)
        mapper.week_start = sample_week_start

        # Monday 00:00 -> slot 0
        assert mapper.datetime_to_slot(datetime(2026, 1, 19, 0, 0)) == 0

        # Monday 08:30 -> slot 34
        assert mapper.datetime_to_slot(datetime(2026, 1, 19, 8, 30)) == 34

        # Tuesday 12:00 -> slot 96 + 48 = 144
        assert mapper.datetime_to_slot(datetime(2026, 1, 20, 12, 0)) == 96 + 48

        # Sunday 20:00 -> slot 6 * 96 + 80 = 656
        assert mapper.datetime_to_slot(datetime(2026, 1, 25, 20, 0)) == 6 * 96 + 80

    def test_slot_to_datetime(self, sample_week_start):
        """Test converting slot back to datetime."""
        mapper = SolverMapper.__new__(SolverMapper)
        mapper.week_start = sample_week_start

        # Slot 0 -> Monday 00:00
        assert mapper.slot_to_datetime(0) == datetime(2026, 1, 19, 0, 0)

        # Slot 34 -> Monday 08:30
        assert mapper.slot_to_datetime(34) == datetime(2026, 1, 19, 8, 30)

        # Slot 144 -> Tuesday 12:00
        assert mapper.slot_to_datetime(144) == datetime(2026, 1, 20, 12, 0)
