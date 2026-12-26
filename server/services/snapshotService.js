// Builds one "snapshot" of the user's day: missions, goals, habits, money, mood.
// The dashboard shows it, and the AI coach reads it to give specific advice.

import Goal from "../models/Goal.js";
import Habit from "../models/Habit.js";
import JournalEntry from "../models/JournalEntry.js";
import DailyMission from "../models/DailyMission.js";
import { monthSummary } from "./financeService.js";
import { habitStats as habitStatsFor } from "./habitStats.js";
import {
  activityStreak,
  summarizeMissions,
  XP_PER_TASK,
  XP_PER_HABIT,
} from "./statsService.js";
import { addDays, toDayKey } from "../utils/date.js";
import { liveProgress } from "./progressService.js";

// Expected progress if the user moved at a steady pace from creation to deadline.
const isBehindSchedule = (goal, today) => {
  if (!goal.deadline) return false;

  const start = new Date(goal.createdAt).getTime();
  const end = new Date(goal.deadline).getTime();
  const now = new Date(`${today}T12:00:00Z`).getTime();
  if (end <= start) return false;

  const expected = Math.min(100, ((now - start) / (end - start)) * 100);
  return goal.progress < expected - 10;
};

// "ARYAN KUMAR SINGH" -> "Aryan"
export const firstName = (name = "") => {
  const first = name.trim().split(/\s+/)[0] || "";
  return first ? first[0].toUpperCase() + first.slice(1).toLowerCase() : "there";
};

// All reads run at the same time (one database round trip instead of seven).
export const buildSnapshot = async (user, today) => {
  const [activeGoals, missions, habits, finance, entries, activity] = await Promise.all([
    Goal.find(
      { user: user._id, status: "active" },
      { title: 1, category: 1, progress: 1, deadline: 1, roadmapGenerated: 1, createdAt: 1, priority: 1, tasksDone: 1 },
    )
      .sort({ createdAt: 1 })
      .lean(),
    // Today's saved plan; it is made by the daily plan job, not here.
    DailyMission.find({ user: user._id, day: today }, { goal: 1, title: 1, tasks: 1, completionPercentage: 1 }).lean(),
    Habit.find({ user: user._id, archived: false }).lean(),
    monthSummary(user, today.slice(0, 7)),
    JournalEntry.find({ user: user._id, day: { $gte: addDays(today, -6), $lte: today } })
      .sort({ day: -1 })
      .lean(),
    // Same streak as the Today page: any task or habit done counts the day.
    activityStreak(user._id, today),
  ]);

  // The same progress the Today and goal pages show (tasks over phases).
  const live = await liveProgress(activeGoals);
  activeGoals.forEach((g) => {
    g.progress = live.get(String(g._id)).progress;
  });

  // Attach goal titles from the goals already loaded (no second round trip).
  const goalsById = new Map(activeGoals.map((g) => [String(g._id), g]));
  missions.forEach((m) => {
    m.goal = goalsById.get(String(m.goal)) || { _id: m.goal };
  });

  const todaySummary = summarizeMissions(missions);
  const { streak } = activity;
  const habitStats = habits.map((h) => {
    const stats = habitStatsFor(h, today);
    return {
      id: h._id,
      name: h.name,
      streak: stats.streak,
      streakUnit: stats.streakUnit,
      doneToday: stats.doneToday,
      // e.g. 2 of the last 7 days, for "keeps being missed"
      doneLast7: stats.week.filter((d) => d.done).length,
      daysTracked: stats.daysTracked,
      targetPerWeek: stats.targetPerWeek,
    };
  });
  const moodAverage = entries.length
    ? Math.round((entries.reduce((s, e) => s + e.mood, 0) / entries.length) * 10) / 10
    : null;
  const xpToday =
    todaySummary.done * XP_PER_TASK + habitStats.filter((h) => h.doneToday).length * XP_PER_HABIT;

  return {
    name: firstName(user.name),
    day: today,
    missions,
    today: {
      ...todaySummary,
      tasks: missions.flatMap((m) =>
        m.tasks.map((t) => ({ title: t.title, minutes: t.minutes, completed: t.completed })),
      ),
    },
    streak,
    xpToday,
    goals: activeGoals.map((g) => ({
      id: g._id,
      title: g.title,
      category: g.category,
      progress: g.progress,
      deadline: g.deadline ? toDayKey(g.deadline) : null,
      roadmapGenerated: g.roadmapGenerated,
      behindSchedule: isBehindSchedule(g, today),
    })),
    habits: habitStats,
    finance: {
      spent: finance.spent,
      income: finance.income,
      budget: finance.budget,
      budgetUsed: finance.budgetUsed,
      currency: finance.currency,
      topCategory: finance.byCategory[0]?.category || null,
    },
    mood: {
      average: moodAverage,
      latest: entries[0] ? { day: entries[0].day, mood: entries[0].mood, title: entries[0].title } : null,
    },
  };
};
