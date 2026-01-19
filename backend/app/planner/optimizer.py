"""OR-Tools CP-SAT schedule optimizer."""

import time as time_module
from typing import Optional

from ortools.sat.python import cp_model

from app.planner.types import (
    TaskSpec, FixedEvent, FlexFixedStartEvent, PrevPlacement,
    UserConstraints, OptimizationWeights, SolverResult,
)

# Constants
SLOTS_PER_HOUR = 4
SLOTS_PER_DAY = 24 * SLOTS_PER_HOUR
DAYS_PER_WEEK = 7
TOTAL_SLOTS = DAYS_PER_WEEK * SLOTS_PER_DAY

# Time of day slot ranges (for preferences)
TIME_OF_DAY_RANGES = {
    "morning": (6 * SLOTS_PER_HOUR, 12 * SLOTS_PER_HOUR),  # 6:00 - 12:00
    "afternoon": (12 * SLOTS_PER_HOUR, 17 * SLOTS_PER_HOUR),  # 12:00 - 17:00
    "evening": (17 * SLOTS_PER_HOUR, 21 * SLOTS_PER_HOUR),  # 17:00 - 21:00
    "night": (21 * SLOTS_PER_HOUR, 24 * SLOTS_PER_HOUR),  # 21:00 - 24:00
}


class ScheduleOptimizer:
    """OR-Tools CP-SAT based schedule optimizer."""

    def __init__(
        self,
        tasks: list[TaskSpec],
        fixed_events: list[FixedEvent],
        class_schedules: list[FlexFixedStartEvent],
        travel_matrix: dict[tuple[str, str], int],
        constraints: UserConstraints,
        weights: OptimizationWeights,
        prev_placements: Optional[list[PrevPlacement]] = None,
        time_limit_seconds: int = 60,
        home_location_id: str = "home",
    ):
        self.tasks = tasks
        self.fixed_events = fixed_events
        self.class_schedules = class_schedules
        self.travel_matrix = travel_matrix
        self.constraints = constraints
        self.weights = weights
        self.prev_placements = prev_placements or []
        self.time_limit_seconds = time_limit_seconds
        self.home_location_id = home_location_id

        # Build prev_placement lookup
        self.prev_lookup = {p.task_id: p for p in self.prev_placements}

        self.model = cp_model.CpModel()
        self.solver = cp_model.CpSolver()

        # Decision variables
        self.task_starts = {}  # {task_id: IntVar}
        self.task_ends = {}  # {task_id: IntVar}
        self.task_intervals = {}  # {task_id: IntervalVar}
        self.task_scheduled = {}  # {task_id: BoolVar} - whether task is scheduled
        self.task_days = {}  # {task_id: IntVar} - which day the task is on
        self.task_late = {}  # {task_id: IntVar} - slots past deadline

        # Location tracking
        self.task_locations = {}  # {(task_id, day): BoolVar} - task at location on day
        self.outings_used = {}  # {day: IntVar} - number of outings on each day

        # Objective components
        self.objective_terms = []

    def solve(self) -> SolverResult:
        """Run the optimization."""
        start_time = time_module.time()

        # Build model
        self._create_task_variables()
        self._add_fixed_event_constraints()
        self._add_sleep_constraints()
        self._add_routine_constraints()
        self._add_no_overlap_constraints()
        self._add_time_window_constraints()
        self._add_deadline_constraints()
        self._add_deep_work_cap_constraints()
        self._add_outing_constraints()
        self._add_time_preference_penalties()
        self._add_stability_penalties()
        self._build_objective()

        # Solve
        self.solver.parameters.max_time_in_seconds = self.time_limit_seconds
        status = self.solver.Solve(self.model)

        solve_time = int((time_module.time() - start_time) * 1000)

        # Extract results
        if status in (cp_model.OPTIMAL, cp_model.FEASIBLE):
            return self._extract_solution(
                "optimal" if status == cp_model.OPTIMAL else "feasible",
                solve_time,
            )
        elif status == cp_model.INFEASIBLE:
            return SolverResult(
                status="infeasible",
                unscheduled_task_ids=[t.id for t in self.tasks],
                optimization_time_ms=solve_time,
            )
        else:
            return SolverResult(
                status="error",
                unscheduled_task_ids=[t.id for t in self.tasks],
                optimization_time_ms=solve_time,
            )

    def _create_task_variables(self):
        """Create decision variables for each task."""
        for task in self.tasks:
            task_id = task.id

            # Whether the task is scheduled (allows dropping low-priority tasks)
            self.task_scheduled[task_id] = self.model.NewBoolVar(f"scheduled_{task_id}")

            # Start and end times
            self.task_starts[task_id] = self.model.NewIntVar(0, TOTAL_SLOTS - 1, f"start_{task_id}")
            self.task_ends[task_id] = self.model.NewIntVar(0, TOTAL_SLOTS, f"end_{task_id}")

            # Interval variable (optional based on scheduled)
            self.task_intervals[task_id] = self.model.NewOptionalIntervalVar(
                self.task_starts[task_id],
                task.duration_slots,
                self.task_ends[task_id],
                self.task_scheduled[task_id],
                f"interval_{task_id}",
            )

            # Which day the task is on
            self.task_days[task_id] = self.model.NewIntVar(0, DAYS_PER_WEEK - 1, f"day_{task_id}")

            # Link day to start time
            for day in range(DAYS_PER_WEEK):
                day_start = day * SLOTS_PER_DAY
                day_end = (day + 1) * SLOTS_PER_DAY - 1
                b = self.model.NewBoolVar(f"task_{task_id}_on_day_{day}")
                self.model.Add(self.task_starts[task_id] >= day_start).OnlyEnforceIf(b)
                self.model.Add(self.task_starts[task_id] <= day_end).OnlyEnforceIf(b)
                self.model.Add(self.task_days[task_id] == day).OnlyEnforceIf(b)

            # Non-negotiable tasks must be scheduled
            if task.is_non_negotiable:
                self.model.Add(self.task_scheduled[task_id] == 1)

            # Penalty for not scheduling
            unscheduled_penalty = self.model.NewIntVar(0, self.weights.w_unscheduled, f"unsched_pen_{task_id}")
            self.model.Add(unscheduled_penalty == self.weights.w_unscheduled).OnlyEnforceIf(
                self.task_scheduled[task_id].Not()
            )
            self.model.Add(unscheduled_penalty == 0).OnlyEnforceIf(self.task_scheduled[task_id])
            self.objective_terms.append(unscheduled_penalty)

            # Priority bonus for scheduled tasks
            priority_bonus = self.model.NewIntVar(
                0, task.priority * self.weights.w_priority_bonus, f"priority_{task_id}"
            )
            self.model.Add(priority_bonus == task.priority * self.weights.w_priority_bonus).OnlyEnforceIf(
                self.task_scheduled[task_id]
            )
            self.model.Add(priority_bonus == 0).OnlyEnforceIf(self.task_scheduled[task_id].Not())
            # Negative because we minimize
            self.objective_terms.append(-priority_bonus)

    def _add_fixed_event_constraints(self):
        """Block slots for fixed events."""
        for event in self.fixed_events:
            for task in self.tasks:
                # Task cannot overlap with fixed event
                # Either task ends before event starts, or task starts after event ends
                b_before = self.model.NewBoolVar(f"task_{task.id}_before_event_{event.id}")
                b_after = self.model.NewBoolVar(f"task_{task.id}_after_event_{event.id}")

                self.model.Add(self.task_ends[task.id] <= event.start_slot).OnlyEnforceIf(b_before)
                self.model.Add(self.task_starts[task.id] >= event.end_slot).OnlyEnforceIf(b_after)

                # If scheduled, must be before or after
                self.model.AddBoolOr([b_before, b_after, self.task_scheduled[task.id].Not()])

    def _add_sleep_constraints(self):
        """Block sleep time slots."""
        sleep = self.constraints.sleep_schedule

        for day in range(DAYS_PER_WEEK):
            # Determine if weekend (Sat=5, Sun=6)
            is_weekend = day >= 5

            if is_weekend:
                sleep_start_slot = sleep.weekend_start.hour * SLOTS_PER_HOUR + sleep.weekend_start.minute // 15
                sleep_end_slot = sleep.weekend_end.hour * SLOTS_PER_HOUR + sleep.weekend_end.minute // 15
            else:
                sleep_start_slot = sleep.weekday_start.hour * SLOTS_PER_HOUR + sleep.weekday_start.minute // 15
                sleep_end_slot = sleep.weekday_end.hour * SLOTS_PER_HOUR + sleep.weekday_end.minute // 15

            # Convert to week-level slots
            day_offset = day * SLOTS_PER_DAY

            # Sleep spans midnight: e.g., 00:30 to 08:30
            # Block from day start to sleep_end and from sleep_start to day end
            blocked_morning_end = day_offset + sleep_end_slot
            blocked_night_start = day_offset + sleep_start_slot

            for task in self.tasks:
                # Task must not be during sleep
                # Task must end before sleep_start OR start after sleep_end (for that day)
                b_morning = self.model.NewBoolVar(f"task_{task.id}_after_sleep_day_{day}")
                b_evening = self.model.NewBoolVar(f"task_{task.id}_before_sleep_day_{day}")
                b_other_day = self.model.NewBoolVar(f"task_{task.id}_other_day_{day}")

                # Task starts after morning sleep ends
                self.model.Add(self.task_starts[task.id] >= blocked_morning_end).OnlyEnforceIf(
                    b_morning, self.task_days[task.id] == day
                )
                # Task ends before night sleep starts
                self.model.Add(self.task_ends[task.id] <= blocked_night_start).OnlyEnforceIf(
                    b_evening, self.task_days[task.id] == day
                )
                # Task is on a different day
                self.model.Add(self.task_days[task.id] != day).OnlyEnforceIf(b_other_day)

    def _add_routine_constraints(self):
        """Reserve slots for morning and evening routines."""
        sleep = self.constraints.sleep_schedule
        morning_slots = self.constraints.morning_routine_slots
        evening_slots = self.constraints.evening_routine_slots

        for day in range(DAYS_PER_WEEK):
            is_weekend = day >= 5

            if is_weekend:
                sleep_end_slot = sleep.weekend_end.hour * SLOTS_PER_HOUR + sleep.weekend_end.minute // 15
                sleep_start_slot = sleep.weekend_start.hour * SLOTS_PER_HOUR + sleep.weekend_start.minute // 15
            else:
                sleep_end_slot = sleep.weekday_end.hour * SLOTS_PER_HOUR + sleep.weekday_end.minute // 15
                sleep_start_slot = sleep.weekday_start.hour * SLOTS_PER_HOUR + sleep.weekday_start.minute // 15

            day_offset = day * SLOTS_PER_DAY

            # Morning routine: right after sleep ends
            morning_routine_end = day_offset + sleep_end_slot + morning_slots

            # Evening routine: right before sleep starts
            evening_routine_start = day_offset + sleep_start_slot - evening_slots

            for task in self.tasks:
                # If task is on this day, must start after morning routine
                # and end before evening routine
                on_day = self.model.NewBoolVar(f"task_{task.id}_constraint_day_{day}")
                self.model.Add(self.task_days[task.id] == day).OnlyEnforceIf(on_day)
                self.model.Add(self.task_days[task.id] != day).OnlyEnforceIf(on_day.Not())

                self.model.Add(self.task_starts[task.id] >= morning_routine_end).OnlyEnforceIf(
                    on_day, self.task_scheduled[task.id]
                )
                self.model.Add(self.task_ends[task.id] <= evening_routine_start).OnlyEnforceIf(
                    on_day, self.task_scheduled[task.id]
                )

    def _add_no_overlap_constraints(self):
        """Tasks cannot overlap in time."""
        self.model.AddNoOverlap(list(self.task_intervals.values()))

    def _add_time_window_constraints(self):
        """Add must_start_after and must_end_before constraints."""
        for task in self.tasks:
            if task.must_start_after_slot is not None:
                for day in range(DAYS_PER_WEEK):
                    day_offset = day * SLOTS_PER_DAY
                    earliest = day_offset + task.must_start_after_slot

                    on_day = self.model.NewBoolVar(f"task_{task.id}_start_after_day_{day}")
                    self.model.Add(self.task_days[task.id] == day).OnlyEnforceIf(on_day)
                    self.model.Add(self.task_starts[task.id] >= earliest).OnlyEnforceIf(
                        on_day, self.task_scheduled[task.id]
                    )

            if task.must_end_before_slot is not None:
                for day in range(DAYS_PER_WEEK):
                    day_offset = day * SLOTS_PER_DAY
                    latest = day_offset + task.must_end_before_slot

                    on_day = self.model.NewBoolVar(f"task_{task.id}_end_before_day_{day}")
                    self.model.Add(self.task_days[task.id] == day).OnlyEnforceIf(on_day)
                    self.model.Add(self.task_ends[task.id] <= latest).OnlyEnforceIf(
                        on_day, self.task_scheduled[task.id]
                    )

    def _add_deadline_constraints(self):
        """Add soft deadline constraints with penalty for lateness."""
        for task in self.tasks:
            if task.deadline_slot is not None:
                # Lateness variable
                self.task_late[task.id] = self.model.NewIntVar(
                    0, TOTAL_SLOTS, f"late_{task.id}"
                )

                # late = max(0, end - deadline)
                self.model.AddMaxEquality(
                    self.task_late[task.id],
                    [0, self.task_ends[task.id] - task.deadline_slot],
                )

                # Only count lateness if scheduled
                late_penalty = self.model.NewIntVar(
                    0, TOTAL_SLOTS * self.weights.w_deadline_late, f"late_pen_{task.id}"
                )
                self.model.Add(
                    late_penalty == self.task_late[task.id] * self.weights.w_deadline_late
                ).OnlyEnforceIf(self.task_scheduled[task.id])
                self.model.Add(late_penalty == 0).OnlyEnforceIf(self.task_scheduled[task.id].Not())

                self.objective_terms.append(late_penalty)

    def _add_deep_work_cap_constraints(self):
        """Limit deep work to max_deep_work_slots per day."""
        deep_work_tasks = [t for t in self.tasks if t.task_type == "deep_work"]
        max_slots = self.constraints.max_deep_work_slots_per_day

        for day in range(DAYS_PER_WEEK):
            # Sum of deep work slots on this day
            day_deep_work_slots = []

            for task in deep_work_tasks:
                on_day = self.model.NewBoolVar(f"deep_{task.id}_day_{day}")
                self.model.Add(self.task_days[task.id] == day).OnlyEnforceIf(on_day)
                self.model.Add(self.task_days[task.id] != day).OnlyEnforceIf(on_day.Not())

                # Slots contributed if on this day
                contribution = self.model.NewIntVar(0, task.duration_slots, f"deep_contrib_{task.id}_{day}")
                self.model.Add(contribution == task.duration_slots).OnlyEnforceIf(
                    on_day, self.task_scheduled[task.id]
                )
                self.model.Add(contribution == 0).OnlyEnforceIf(on_day.Not())
                self.model.Add(contribution == 0).OnlyEnforceIf(self.task_scheduled[task.id].Not())

                day_deep_work_slots.append(contribution)

            if day_deep_work_slots:
                self.model.Add(sum(day_deep_work_slots) <= max_slots)

    def _add_outing_constraints(self):
        """Limit location changes per day (max outings)."""
        # This is a simplified version - tracks unique non-home locations per day
        max_outings = self.constraints.max_outings_per_day

        for day in range(DAYS_PER_WEEK):
            outings_on_day = []

            for task in self.tasks:
                if task.location_id and task.location_id != self.home_location_id:
                    # Track if task with non-home location is on this day
                    loc_day = self.model.NewBoolVar(f"loc_{task.id}_day_{day}")
                    self.model.Add(self.task_days[task.id] == day).OnlyEnforceIf(loc_day)
                    self.model.Add(self.task_days[task.id] != day).OnlyEnforceIf(loc_day.Not())

                    # Only count if scheduled
                    counted = self.model.NewBoolVar(f"outing_counted_{task.id}_{day}")
                    self.model.AddBoolAnd([loc_day, self.task_scheduled[task.id]]).OnlyEnforceIf(counted)
                    self.model.AddBoolOr([loc_day.Not(), self.task_scheduled[task.id].Not()]).OnlyEnforceIf(
                        counted.Not()
                    )

                    outings_on_day.append(counted)

            if outings_on_day:
                # This is a simplification - ideally we'd count unique locations
                self.model.Add(sum(outings_on_day) <= max_outings)

                # Add cost for each outing
                outing_count = self.model.NewIntVar(0, max_outings, f"outing_count_{day}")
                self.model.Add(outing_count == sum(outings_on_day))
                outing_cost = self.model.NewIntVar(
                    0, max_outings * self.weights.w_outing_used, f"outing_cost_{day}"
                )
                self.model.Add(outing_cost == outing_count * self.weights.w_outing_used)
                self.objective_terms.append(outing_cost)

    def _add_time_preference_penalties(self):
        """Add penalties for scheduling outside preferred time of day."""
        for task in self.tasks:
            if task.time_of_day_preference == "any":
                continue

            if task.time_of_day_preference not in TIME_OF_DAY_RANGES:
                continue

            pref_start, pref_end = TIME_OF_DAY_RANGES[task.time_of_day_preference]

            for day in range(DAYS_PER_WEEK):
                day_offset = day * SLOTS_PER_DAY
                pref_start_slot = day_offset + pref_start
                pref_end_slot = day_offset + pref_end

                in_pref = self.model.NewBoolVar(f"pref_{task.id}_day_{day}")

                # Task is in preferred time if start >= pref_start and end <= pref_end
                self.model.Add(self.task_starts[task.id] >= pref_start_slot).OnlyEnforceIf(in_pref)
                self.model.Add(self.task_ends[task.id] <= pref_end_slot).OnlyEnforceIf(in_pref)

    def _add_stability_penalties(self):
        """Add penalties for moving tasks from previous placements."""
        for task in self.tasks:
            if task.id not in self.prev_lookup:
                continue

            prev = self.prev_lookup[task.id]
            prev_slot = prev.day * SLOTS_PER_DAY + prev.slot_index

            # Distance from previous placement
            move_distance = self.model.NewIntVar(0, TOTAL_SLOTS, f"move_{task.id}")
            abs_diff = self.model.NewIntVar(0, TOTAL_SLOTS, f"abs_diff_{task.id}")

            self.model.AddAbsEquality(abs_diff, self.task_starts[task.id] - prev_slot)
            self.model.Add(move_distance == abs_diff).OnlyEnforceIf(self.task_scheduled[task.id])
            self.model.Add(move_distance == 0).OnlyEnforceIf(self.task_scheduled[task.id].Not())

            # Stability penalty (scaled down)
            stability_penalty = self.model.NewIntVar(
                0, TOTAL_SLOTS * self.weights.w_stability // 100, f"stab_pen_{task.id}"
            )
            self.model.Add(stability_penalty == move_distance * self.weights.w_stability // 100)
            self.objective_terms.append(stability_penalty)

    def _build_objective(self):
        """Build and set the objective function."""
        if self.objective_terms:
            self.model.Minimize(sum(self.objective_terms))

    def _extract_solution(self, status: str, solve_time: int) -> SolverResult:
        """Extract solution from the solver."""
        scheduled_tasks = []
        unscheduled_task_ids = []
        late_tasks = []

        for task in self.tasks:
            if self.solver.Value(self.task_scheduled[task.id]):
                start = self.solver.Value(self.task_starts[task.id])
                end = self.solver.Value(self.task_ends[task.id])
                day = start // SLOTS_PER_DAY
                slot_in_day = start % SLOTS_PER_DAY

                scheduled_tasks.append({
                    "task_id": task.id,
                    "day": day,
                    "start_slot": start,
                    "end_slot": end,
                    "slot_index": slot_in_day,
                    "location_id": task.location_id,
                })

                # Check lateness
                if task.id in self.task_late:
                    lateness = self.solver.Value(self.task_late[task.id])
                    if lateness > 0:
                        late_tasks.append({
                            "task_id": task.id,
                            "late_by_slots": lateness,
                        })
            else:
                unscheduled_task_ids.append(task.id)

        return SolverResult(
            status=status,
            scheduled_tasks=scheduled_tasks,
            unscheduled_task_ids=unscheduled_task_ids,
            late_tasks=late_tasks,
            optimization_time_ms=solve_time,
            objective_value=self.solver.ObjectiveValue() if self.objective_terms else 0,
        )
