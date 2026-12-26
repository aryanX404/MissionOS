// Midday check-in (optional, Settings → "Midday check-in", off by default).
// When the user opens the app after 13:00, the AI looks at what's done and
// what's open and may suggest moving tasks to tomorrow. It runs at most once
// a day, the result is saved, and nothing changes until the user taps Apply.

import mongoose from "mongoose";
import DailyMission, { taskStatus } from "../models/DailyMission.js";
import DayPlan from "../models/DayPlan.js";
import Goal from "../models/Goal.js";
import { middayCheck } from "../ai/index.js";
import { hourInZone } from "../utils/date.js";
import { syncGoalProgressLater } from "./progressService.js";

export const MIDDAY_HOUR = 13;
const DAY_END_HOUR = 22;

export const middayDue = (user) => Boolean(user.middayCheckIn) && hourInZone(user.timezone) >= MIDDAY_HOUR;

// What the card shows (null when there's nothing to show).
export const publicMidday = (dayPlan) => {
  const m = dayPlan?.midday;
  if (!m?.state) return null;
  return { message: m.message, changes: m.changes || [], state: m.state };
};

const middayInput = (missions, goals, user) => {
  const hour = hourInZone(user.timezone);
  const byId = new Map(goals.map((g) => [String(g._id), g]));
  return {
    now: `${String(hour).padStart(2, "0")}:00`,
    // Share of today's work time that is left (work time ends at 22:00).
    dayLeftShare: Math.max(0.1, Math.min(1, (DAY_END_HOUR - hour) / (DAY_END_HOUR - 8))),
    goals: missions
      .filter((m) => byId.has(String(m.goal)))
      .map((m) => ({
        goalId: String(m.goal),
        title: byId.get(String(m.goal)).title,
        hoursPerDay: byId.get(String(m.goal)).estimatedDailyHours || 2,
        tasks: m.tasks.map((t) => ({ taskId: String(t._id), title: t.title, minutes: t.minutes, status: taskStatus(t) })),
      })),
  };
};

// Run (once) and save the check-in. Returns what the card shows, or null.
export const runMidday = async (user, day) => {
  if (!middayDue(user)) return null;

  const existing = await DayPlan.findOne({ user: user._id, day }).lean();
  if (existing?.midday?.state) return publicMidday(existing);

  const [missions, goals] = await Promise.all([
    DailyMission.find({ user: user._id, day }).lean(),
    Goal.find({ user: user._id, status: "active" }, { title: 1, estimatedDailyHours: 1 }).lean(),
  ]);
  const input = middayInput(missions, goals, user);
  if (!input.goals.some((g) => g.tasks.some((t) => t.status === "todo"))) return null; // nothing open

  const result = await middayCheck({ userId: user._id, day, input });
  const midday = { message: result.message, changes: result.changes, state: "shown", source: result.source, at: new Date() };
  // Only the first saved check-in counts (two tabs opening at once).
  const saved = await DayPlan.findOneAndUpdate(
    { user: user._id, day, "midday.state": { $exists: false } },
    { $set: { midday } },
    { new: true, upsert: true },
  )
    .lean()
    .catch(async (error) => {
      if (error.code !== 11000) throw error;
      return DayPlan.findOne({ user: user._id, day }).lean();
    });
  return publicMidday(saved);
};

// "Apply": move the suggested tasks to tomorrow and add the suggested ones.
export const applyMidday = async (user, day) => {
  const plan = await DayPlan.findOne({ user: user._id, day });
  if (plan?.midday?.state !== "shown") return publicMidday(plan);

  for (const change of plan.midday.changes) {
    const mission = await DailyMission.findOne({ user: user._id, day, goal: change.goalId });
    if (!mission) continue;
    const now = new Date();
    mission.tasks.forEach((t) => {
      if (change.moveToTomorrow.includes(String(t._id)) && taskStatus(t) === "todo") {
        t.status = "moved";
        t.statusAt = now;
      }
    });
    change.add.forEach((t) =>
      mission.tasks.push({ _id: new mongoose.Types.ObjectId(), title: t.title, minutes: t.minutes, reason: t.why || "" }),
    );
    mission.syncStatus();
    await mission.save();
    syncGoalProgressLater(mission.goal);
  }

  plan.midday.state = "applied";
  await plan.save();
  return publicMidday(plan);
};

export const dismissMidday = async (user, day) => {
  const plan = await DayPlan.findOneAndUpdate(
    { user: user._id, day, "midday.state": "shown" },
    { $set: { "midday.state": "dismissed" } },
    { new: true },
  ).lean();
  return publicMidday(plan);
};
