// The weekly review: Sunday (that week) or the first open after it (the
// week before). Numbers from the database, 3 lines + 1 suggestion from the
// AI (offline: written from the numbers). Saved once per week as a WeekLog.

import Goal from "../models/Goal.js";
import Habit from "../models/Habit.js";
import WeekLog from "../models/WeekLog.js";
import DailyMission, { taskStatus } from "../models/DailyMission.js";
import { weekAnswer } from "../ai/index.js";
import { weekStart } from "./habitStats.js";
import { addDays } from "../utils/date.js";

// Which week the review is about on `day`: this week on Sunday, else last week.
export const reviewWeekFor = (day) => {
  const monday = weekStart(day);
  const isSunday = addDays(monday, 6) === day;
  const start = isSunday ? monday : addDays(monday, -7);
  return { start, end: addDays(start, 6) };
};

// "Write a ROS 2 node…" -> "write". Task titles start with a verb.
const kindOf = (title) => (title.trim().split(/\s+/)[0] || "").replace(/[^a-z]/gi, "").toLowerCase();

export const numbersFor = async (userId, start, end, today) => {
  const [missions, goals, habits] = await Promise.all([
    DailyMission.find({ user: userId, day: { $gte: start, $lte: end } }, { goal: 1, day: 1, tasks: 1 }).lean(),
    Goal.find({ user: userId }, { title: 1, estimatedDailyHours: 1, status: 1 }).lean(),
    Habit.find({ user: userId, archived: false }, { name: 1, targetPerWeek: 1, completions: 1, createdAt: 1 }).lean(),
  ]);

  const byGoal = new Map();
  const skipped = new Map();
  for (const m of missions) {
    const g = byGoal.get(String(m.goal)) || { planned: 0, done: 0, minutesDone: 0 };
    for (const t of m.tasks) {
      const status = taskStatus(t);
      if (status === "moved") continue;
      g.planned += 1;
      if (status === "done") {
        g.done += 1;
        g.minutesDone += t.minutes || 0;
      } else if (status === "skipped" || (status === "todo" && m.day < today)) {
        const kind = kindOf(t.title);
        const entry = skipped.get(kind) || { count: 0, example: t.title };
        entry.count += 1;
        skipped.set(kind, entry);
      }
    }
    byGoal.set(String(m.goal), g);
  }

  const goalRows = goals
    .filter((g) => byGoal.has(String(g._id)))
    .map((g) => ({ goalId: String(g._id), title: g.title, hoursPerDay: g.estimatedDailyHours || 2, ...byGoal.get(String(g._id)) }));

  // Habits made after the week don't count for it.
  const habitRows = habits.filter((h) => !h.createdAt || h.createdAt.toISOString().slice(0, 10) <= end).map((h) => ({
    habitId: String(h._id),
    name: h.name,
    done: (h.completions || []).filter((d) => d >= start && d <= end).length,
    target: h.targetPerWeek || 7,
  }));

  const [kind, top] = [...skipped].sort((a, b) => b[1].count - a[1].count)[0] || [];
  const mostSkipped = top && top.count >= 2 ? { kind, count: top.count, example: top.example } : undefined;
  return { goals: goalRows, habits: habitRows, mostSkipped };
};

const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);

export const offlineReview = ({ goals, habits, mostSkipped }) => {
  const planned = goals.reduce((s, g) => s + g.planned, 0);
  const done = goals.reduce((s, g) => s + g.done, 0);
  const best = [...goals].sort((a, b) => pct(b.done, b.planned) - pct(a.done, a.planned))[0];
  const worst = [...goals].sort((a, b) => pct(a.done, a.planned) - pct(b.done, b.planned))[0];
  const habitDone = habits.reduce((s, h) => s + Math.min(h.done, h.target), 0);
  const habitTarget = habits.reduce((s, h) => s + h.target, 0);

  const summary = [
    `${done} of ${planned} planned tasks done (${pct(done, planned)}%)${best ? `, best on ${best.title}` : ""}.`,
    habits.length ? `Habits: ${habitDone} of ${habitTarget} check-ins (${pct(habitDone, habitTarget)}%).` : "No habits tracked yet.",
    mostSkipped
      ? `"${mostSkipped.kind[0].toUpperCase()}${mostSkipped.kind.slice(1)}" tasks were skipped most (${mostSkipped.count}x).`
      : "Nothing was skipped again and again.",
  ];

  if (worst && worst.planned >= 4 && pct(worst.done, worst.planned) < 50) {
    const hours = Math.max(0.5, Math.round(worst.hoursPerDay * Math.max(0.5, worst.done / worst.planned) * 2) / 2);
    if (hours < worst.hoursPerDay) {
      return {
        summary,
        suggestion: { text: `Plan ${hours}h a day for ${worst.title} instead of ${worst.hoursPerDay}h, so the plan matches what you really do.`, goalId: worst.goalId, hoursPerDay: hours },
      };
    }
  }
  return { summary, suggestion: { text: "Keep the same plan next week: it's working.", goalId: "", hoursPerDay: 0 } };
};

// Get the week's review, making it the first time it's asked for.
export const getWeekLog = async (userId, start, today) => {
  const found = await WeekLog.findOne({ user: userId, weekStart: start }).lean();
  if (found) return found;

  const end = addDays(start, 6);
  const numbers = await numbersFor(userId, start, end, today);
  if (!numbers.goals.length && !numbers.habits.some((h) => h.done)) return null;

  const ai = await weekAnswer({
    userId,
    day: today,
    input: {
      week: `${start} to ${end}`,
      goals: numbers.goals,
      habits: numbers.habits,
      mostSkippedTaskType: numbers.mostSkipped || null,
    },
  });
  const valid = ai && (!ai.suggestion.goalId || numbers.goals.some((g) => g.goalId === ai.suggestion.goalId));
  const review = valid ? ai : offlineReview(numbers);

  try {
    const log = await WeekLog.create({
      user: userId,
      weekStart: start,
      weekEnd: end,
      goals: numbers.goals,
      habits: numbers.habits,
      mostSkipped: numbers.mostSkipped,
      summary: review.summary.slice(0, 3),
      suggestion: { ...review.suggestion, state: review.suggestion.goalId ? "open" : "none" },
      source: valid ? "ai" : "offline",
    });
    return log.toObject();
  } catch (error) {
    if (error.code === 11000) return WeekLog.findOne({ user: userId, weekStart: start }).lean();
    throw error;
  }
};
