// Stats for one habit, shared by the Habits API and the Today page.
//
// Daily habits (7 times a week) have a streak in days. Habits done X times a
// week have a streak in weeks: consecutive weeks (Monday-Sunday) that reached
// X. The current week counts once it reaches X; until then the streak runs to
// last week. The client mirrors this in client/src/utils/habits.js.

import { addDays, lastNDays, toDayKey } from "../utils/date.js";
import { countStreak, longestStreak } from "./statsService.js";

// Monday of the week that contains `day` (YYYY-MM-DD).
export const weekStart = (day) => {
  const weekday = new Date(`${day}T12:00:00Z`).getUTCDay(); // 0 = Sunday
  return addDays(day, -((weekday + 6) % 7));
};

const weeksMeetingTarget = (completions, target) => {
  const counts = new Map();
  completions.forEach((d) => {
    const w = weekStart(d);
    counts.set(w, (counts.get(w) || 0) + 1);
  });
  return new Set([...counts].filter(([, n]) => n >= target).map(([w]) => w));
};

export const habitStats = (habit, today) => {
  const completions = habit.completions || [];
  const done = new Set(completions);
  const target = habit.targetPerWeek || 7;
  const week = lastNDays(today, 7);
  let streak;
  let bestStreak;

  if (target >= 7) {
    streak = countStreak((d) => done.has(d), today);
    bestStreak = longestStreak(completions);
  } else {
    const good = weeksMeetingTarget(completions, target);
    const thisWeek = weekStart(today);
    let w = good.has(thisWeek) ? thisWeek : addDays(thisWeek, -7);
    streak = 0;
    while (good.has(w)) {
      streak += 1;
      w = addDays(w, -7);
    }
    const sorted = [...good].sort();
    bestStreak = 0;
    let run = 0;
    sorted.forEach((wk, i) => {
      run = i > 0 && addDays(sorted[i - 1], 7) === wk ? run + 1 : 1;
      bestStreak = Math.max(bestStreak, run);
    });
  }

  return {
    _id: habit._id,
    name: habit.name,
    description: habit.description || "",
    timeOfDay: habit.timeOfDay || "any",
    targetPerWeek: target,
    completions,
    doneToday: done.has(today),
    streak,
    bestStreak,
    streakUnit: target >= 7 ? "day" : "week",
    doneThisWeek: completions.filter((d) => d >= weekStart(today) && d <= today).length,
    week: week.map((day) => ({ day, done: done.has(day) })),
    // How many of the last 7 days the habit existed (new habits aren't "missed").
    daysTracked: habit.createdAt ? week.filter((d) => d >= toDayKey(habit.createdAt)).length : 7,
    createdAt: habit.createdAt,
  };
};
