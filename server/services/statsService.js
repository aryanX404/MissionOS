// Shared calculations used by habits, the dashboard, analytics and the coach.

import DailyMission from "../models/DailyMission.js";
import Habit from "../models/Habit.js";
import DayPlan from "../models/DayPlan.js";
import { addDays } from "../utils/date.js";

export const XP_PER_TASK = 10;
export const XP_PER_HABIT = 5;

// Count consecutive days (ending today) for which `isActive(day)` is true.
// If today isn't done yet, the streak still counts from yesterday:
// you haven't broken it until the day is over.
// `isRest(day)`: rest days don't count, but they don't break the streak.
export const countStreak = (isActive, today, isRest = () => false) => {
  let day = isActive(today) || isRest(today) ? today : addDays(today, -1);
  let streak = 0;

  for (;;) {
    if (isActive(day)) streak += 1;
    else if (!isRest(day)) break;
    day = addDays(day, -1);
  }

  return streak;
};

// A habit's current streak, from its list of completed days.
export const habitStreak = (habit, today) => {
  const done = new Set(habit.completions);
  return countStreak((day) => done.has(day), today);
};

// Longest run of consecutive days in a sorted list of day keys.
export const longestStreak = (days) => {
  const sorted = [...new Set(days)].sort();
  let best = 0;
  let current = 0;

  sorted.forEach((day, i) => {
    current = i > 0 && addDays(sorted[i - 1], 1) === day ? current + 1 : 1;
    best = Math.max(best, current);
  });

  return best;
};

// THE streak, used everywhere (Today, coach, planner): a day counts when the
// user completed at least one task OR at least one habit that day. Today
// counts as soon as that happens; until then the streak runs to yesterday.
// `habits` (lean, with completions) can be passed in to save a query.
export const activityDays = async (userId, habits) => {
  const [missionDays, habitList] = await Promise.all([
    DailyMission.distinct("day", { user: userId, $or: [{ "tasks.status": "done" }, { "tasks.completed": true }] }),
    habits || Habit.find({ user: userId }, { completions: 1 }).lean(),
  ]);
  return new Set([...missionDays, ...habitList.flatMap((h) => h.completions || [])]);
};

// Rest days (one a week, see missionController.setRestDay) keep the streak.
export const activityStreak = async (userId, today, habits) => {
  const [days, rest] = await Promise.all([
    activityDays(userId, habits),
    DayPlan.distinct("day", { user: userId, rest: true }),
  ]);
  const restDays = new Set(rest);
  return {
    streak: countStreak((d) => days.has(d), today, (d) => restDays.has(d)),
    activeToday: days.has(today),
  };
};

// Kept for older callers (dashboard, analytics): same streak as above.
export const missionStreak = async (userId, today) => (await activityStreak(userId, today)).streak;

// Summary of a list of missions (usually all of today's).
export const summarizeMissions = (missions) => {
  const tasks = missions.flatMap((m) => m.tasks);
  const done = tasks.filter((t) => t.completed).length;

  return {
    total: tasks.length,
    done,
    percentage: tasks.length ? Math.round((done / tasks.length) * 100) : 0,
    minutesPlanned: tasks.reduce((sum, t) => sum + (t.minutes || 0), 0),
  };
};
