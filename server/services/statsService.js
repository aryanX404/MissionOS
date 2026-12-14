// Shared calculations used by habits, the dashboard, analytics and the coach.

import DailyMission from "../models/DailyMission.js";
import { addDays } from "../utils/date.js";

export const XP_PER_TASK = 10;
export const XP_PER_HABIT = 5;

// Count consecutive days (ending today) for which `isActive(day)` is true.
// If today isn't done yet, the streak still counts from yesterday:
// you haven't broken it until the day is over.
export const countStreak = (isActive, today) => {
  let day = isActive(today) ? today : addDays(today, -1);
  let streak = 0;

  while (isActive(day)) {
    streak += 1;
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

// Mission streak: days on which at least one mission task was completed.
export const missionStreak = async (userId, today) => {
  const missions = await DailyMission.find(
    { user: userId, completionPercentage: { $gt: 0 } },
    { day: 1 },
  );
  const activeDays = new Set(missions.map((m) => m.day));
  return countStreak((day) => activeDays.has(day), today);
};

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
