import Goal from "../models/Goal.js";
import Habit from "../models/Habit.js";
import DailyMission from "../models/DailyMission.js";
import JournalEntry from "../models/JournalEntry.js";
import Transaction from "../models/Transaction.js";
import { dayKeyFrom, lastNDays } from "../utils/date.js";
import {
  missionStreak,
  longestStreak,
  XP_PER_TASK,
  XP_PER_HABIT,
} from "../services/statsService.js";

const average = (numbers) =>
  numbers.length ? Math.round(numbers.reduce((a, b) => a + b, 0) / numbers.length) : 0;

// GET /api/analytics?day=YYYY-MM-DD&days=30
export const getAnalytics = async (req, res) => {
  const today = dayKeyFrom(req.query.day);
  const range = [7, 30, 90].includes(Number(req.query.days)) ? Number(req.query.days) : 30;
  const days = lastNDays(today, range);
  const from = days[0];
  const userId = req.user._id;

  const [missions, habits, entries, transactions, goals] = await Promise.all([
    DailyMission.find({ user: userId, day: { $gte: from, $lte: today } }),
    Habit.find({ user: userId, archived: false }),
    JournalEntry.find({ user: userId, day: { $gte: from, $lte: today } }),
    Transaction.find({ user: userId, type: "expense", day: { $gte: from, $lte: today } }),
    Goal.find({ user: userId }),
  ]);

  // ---- Per-day series for the charts ----
  const series = days.map((day) => {
    const dayMissions = missions.filter((m) => m.day === day);
    const tasks = dayMissions.flatMap((m) => m.tasks);
    const tasksDone = tasks.filter((t) => t.completed).length;

    const habitsDone = habits.filter((h) => h.completions.includes(day)).length;

    const moods = entries.filter((e) => e.day === day).map((e) => e.mood);

    const spent = transactions
      .filter((t) => t.day === day)
      .reduce((sum, t) => sum + t.amount, 0);

    return {
      day,
      tasksTotal: tasks.length,
      tasksDone,
      missionPercentage: tasks.length ? Math.round((tasksDone / tasks.length) * 100) : null,
      habitsDone,
      habitsTotal: habits.length,
      mood: moods.length ? Math.round((moods.reduce((a, b) => a + b, 0) / moods.length) * 10) / 10 : null,
      spent,
    };
  });

  // ---- Totals ----
  const tasksDone = series.reduce((s, d) => s + d.tasksDone, 0);
  const tasksTotal = series.reduce((s, d) => s + d.tasksTotal, 0);
  const habitChecks = series.reduce((s, d) => s + d.habitsDone, 0);

  const activeMissionDays = missions.filter((m) => m.completionPercentage > 0).map((m) => m.day);

  const spendByCategory = {};
  transactions.forEach((t) => {
    spendByCategory[t.category] = (spendByCategory[t.category] || 0) + t.amount;
  });

  const goalsByCategory = {};
  goals.forEach((g) => {
    goalsByCategory[g.category] = goalsByCategory[g.category] || { count: 0, progress: [] };
    goalsByCategory[g.category].count += 1;
    goalsByCategory[g.category].progress.push(g.progress);
  });

  res.json({
    range,
    from,
    to: today,
    series,
    totals: {
      tasksDone,
      tasksTotal,
      missionCompletionRate: tasksTotal ? Math.round((tasksDone / tasksTotal) * 100) : 0,
      habitCompletionRate: habits.length
        ? Math.round((habitChecks / (habits.length * range)) * 100)
        : 0,
      xp: tasksDone * XP_PER_TASK + habitChecks * XP_PER_HABIT,
      currentStreak: await missionStreak(userId, today),
      bestStreak: longestStreak(activeMissionDays),
      averageMood: average(entries.map((e) => e.mood * 10)) / 10 || null,
      totalSpent: transactions.reduce((s, t) => s + t.amount, 0),
      currency: req.user.currency,
    },
    goals: {
      total: goals.length,
      active: goals.filter((g) => g.status === "active").length,
      completed: goals.filter((g) => g.status === "completed").length,
      averageProgress: average(goals.map((g) => g.progress)),
      byCategory: Object.entries(goalsByCategory).map(([category, data]) => ({
        category,
        count: data.count,
        averageProgress: average(data.progress),
      })),
      list: goals
        .filter((g) => g.status !== "archived")
        .map((g) => ({ id: g._id, title: g.title, category: g.category, progress: g.progress, status: g.status })),
    },
    spendByCategory: Object.entries(spendByCategory)
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount),
    habits: habits.map((h) => ({
      id: h._id,
      name: h.name,
      rate: Math.round((days.filter((d) => h.completions.includes(d)).length / range) * 100),
    })),
  });
};
