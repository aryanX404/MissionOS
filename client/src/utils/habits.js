// Habit stats in the browser, so a tick updates the streak instantly.
// Same rules as the server (server/services/habitStats.js):
// daily habits count days in a row; "X days a week" habits count weeks in a
// row that reached X (this week counts once it does).
import { addDays, todayKey } from "./date";

const weekStart = (day) => {
  const [y, m, d] = day.split("-").map(Number);
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return addDays(day, -((weekday + 6) % 7));
};

const streakOf = (has, from, step) => {
  let n = 0;
  let k = from;
  while (has(k)) {
    n += 1;
    k = addDays(k, -step);
  }
  return n;
};

const bestRun = (keys, step) => {
  const sorted = [...new Set(keys)].sort();
  let best = 0;
  let run = 0;
  sorted.forEach((k, i) => {
    run = i > 0 && addDays(sorted[i - 1], step) === k ? run + 1 : 1;
    best = Math.max(best, run);
  });
  return best;
};

export const habitStats = (habit, today = todayKey()) => {
  const completions = habit.completions || [];
  const done = new Set(completions);
  const target = habit.targetPerWeek || 7;
  let streak;
  let bestStreak;

  if (target >= 7) {
    streak = streakOf((d) => done.has(d), done.has(today) ? today : addDays(today, -1), 1);
    bestStreak = bestRun(completions, 1);
  } else {
    const counts = new Map();
    completions.forEach((d) => counts.set(weekStart(d), (counts.get(weekStart(d)) || 0) + 1));
    const good = new Set([...counts].filter(([, n]) => n >= target).map(([w]) => w));
    const thisWeek = weekStart(today);
    streak = streakOf((w) => good.has(w), good.has(thisWeek) ? thisWeek : addDays(thisWeek, -7), 7);
    bestStreak = bestRun([...good], 7);
  }

  return {
    ...habit,
    completions,
    doneToday: done.has(today),
    streak,
    bestStreak: Math.max(bestStreak, streak),
    streakUnit: target >= 7 ? "day" : "week",
    doneThisWeek: completions.filter((d) => d >= weekStart(today) && d <= today).length,
    week: Array.from({ length: 7 }, (_, i) => addDays(today, i - 6)).map((day) => ({ day, done: done.has(day) })),
  };
};

// The same habit with `day` set to done / not done.
export const withDay = (habit, day, isDone) => {
  const rest = (habit.completions || []).filter((d) => d !== day);
  return habitStats({ ...habit, completions: isDone ? [...rest, day] : rest });
};

export const STREAK_MILESTONES = [7, 30, 100];

// "7-day streak on Read 10 pages" once per habit and milestone.
export const milestoneReached = (before, after) => {
  const hit = STREAK_MILESTONES.find((n) => before.streak < n && after.streak >= n);
  if (!hit) return null;
  const key = `missionos-milestone-${after._id}-${hit}`;
  try {
    if (localStorage.getItem(key)) return null;
    localStorage.setItem(key, "1");
  } catch {
    // no storage: still show it
  }
  return `🔥 ${hit}-${after.streakUnit} streak on ${after.name}`;
};
