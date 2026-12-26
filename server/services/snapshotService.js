// Builds one "snapshot" of the user's day: missions, goals, habits, money, mood.
// The dashboard shows it, and the AI coach reads it to give specific advice.

import Goal from "../models/Goal.js";
import Habit from "../models/Habit.js";
import JournalEntry from "../models/JournalEntry.js";
import DailyMission from "../models/DailyMission.js";
import { getOrCreateMission } from "./missionService.js";
import { monthSummary } from "./financeService.js";
import {
  habitStreak,
  missionStreak,
  summarizeMissions,
  XP_PER_TASK,
  XP_PER_HABIT,
} from "./statsService.js";
import { addDays, toDayKey } from "../utils/date.js";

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

export const buildSnapshot = async (user, today) => {
  // Today's missions (generated on first request of the day)
  const activeGoals = await Goal.find({ user: user._id, status: "active" }).sort({ priority: 1, createdAt: -1 });

  const missions = [];
  for (const goal of activeGoals.filter((g) => g.roadmapGenerated)) {
    const mission = await getOrCreateMission(goal, today);
    if (mission) missions.push(mission);
  }
  await DailyMission.populate(missions, { path: "goal", select: "title category priority" });

  const todaySummary = summarizeMissions(missions);

  // Habits
  const habits = await Habit.find({ user: user._id, archived: false });
  const habitStats = habits.map((h) => ({
    id: h._id,
    name: h.name,
    streak: habitStreak(h, today),
    doneToday: h.completions.includes(today),
  }));

  // Finance (this month)
  const finance = await monthSummary(user, today.slice(0, 7));

  // Mood: last 7 days of journal entries
  const entries = await JournalEntry.find({
    user: user._id,
    day: { $gte: addDays(today, -6), $lte: today },
  }).sort({ day: -1 });
  const moodAverage = entries.length
    ? Math.round((entries.reduce((s, e) => s + e.mood, 0) / entries.length) * 10) / 10
    : null;

  const streak = await missionStreak(user._id, today);
  const xpToday =
    todaySummary.done * XP_PER_TASK +
    habitStats.filter((h) => h.doneToday).length * XP_PER_HABIT;

  return {
    name: user.name.split(" ")[0],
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
