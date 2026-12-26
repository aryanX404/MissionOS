import Goal from "../models/Goal.js";
import * as availability from "../services/availabilityService.js";

import { checkReality } from "../services/realityService.js";
import { fitToday } from "../services/dailyPlanService.js";
import { weekStart } from "../services/habitStats.js";
import { dayKeyFrom, daysBetween, isDayKey, toDayKey } from "../utils/date.js";

const TIGHT_DAYS = 14;
// A locked plan's verdict from the live check: on time, a little late, late.
const verdictFromReality = (reality, deadline) => {
  if (!deadline || !reality?.finishDay) return "realistic";
  const late = daysBetween(deadline, reality.finishDay);
  return late <= 0 ? "realistic" : late <= TIGHT_DAYS ? "tight" : "unrealistic";
};

const RANK = { realistic: 0, tight: 1, unrealistic: 2 };
const verdictOf = (goal) => goal.feasibility?.verdict || (goal.reality?.realistic === false ? "unrealistic" : "realistic");

// Re-check every locked goal with the live check (pace, what's left, marked
// days) and keep its badge in step; report those whose verdict got worse, so
// the user can choose what to do (the plan itself never changes here).
const recheck = async (userId, day) => {
  const goals = await availability.goalsToRecheck(userId);
  const one = async (goal) => {
    const before = verdictOf(goal);
    const deadline = goal.deadline ? toDayKey(goal.deadline) : null;
    let reality;
    try {
      reality = await checkReality(goal, day, { force: true });
    } catch (error) {
      console.warn(`Recheck after calendar change failed for ${goal._id}: ${error.message}`);
      return null;
    }
    if (!reality) return null;
    goal.reality = reality;
    const after = verdictFromReality(reality, deadline);
    if (goal.feasibility?.verdict !== after || goal.feasibility?.suggestedDeadline !== reality.finishDay) {
      await Goal.updateOne(
        { _id: goal._id },
        { $set: { "feasibility.verdict": after, "feasibility.suggestedDeadline": reality.finishDay } },
      );
    }
    if (RANK[after] > RANK[before]) {
      return {
        goalId: String(goal._id),
        title: goal.title,
        from: before,
        to: after,
        deadline,
        finishDay: reality.finishDay,
      };
    }
    return null;
  };
  return (await Promise.all(goals.map(one))).filter(Boolean);
};

// Today marked "A little" / "Half" after it was planned: fit the open tasks.
const fitTodayTo = async (userId, today, mark, usualMinutes) => {
  if (!mark || mark.amount === "none") return;
  const total = mark.amount === "little" ? availability.LITTLE_MINUTES : Math.max(15, Math.round(usualMinutes / 2 / 5) * 5);
  try {
    await fitToday(userId, today, total);
  } catch (error) {
    console.warn(`Couldn't fit today to the calendar: ${error.message}`);
  }
};

// GET /api/availability?from=YYYY-MM-DD&weeks=8
export const getCalendar = async (req, res) => {
  const from = isDayKey(req.query.from) ? req.query.from : weekStart(dayKeyFrom(req.query.day));
  const weeks = Math.min(12, Math.max(1, Number(req.query.weeks) || 8));
  res.json(await availability.calendarView(req.user._id, from, weeks));
};

const respond = async (req, res, list) => {
  const today = dayKeyFrom(req.body.day);
  const mark = await availability.afterChange(req.user._id, list, today);
  const goals = await Goal.find({ user: req.user._id, status: "active", roadmapGenerated: true }, { estimatedDailyHours: 1 }).lean();
  await fitTodayTo(req.user._id, today, mark, goals.reduce((s, g) => s + Math.round((g.estimatedDailyHours || 2) * 60), 0));
  const [view, changes] = await Promise.all([
    availability.calendarView(req.user._id, isDayKey(req.body.from) ? req.body.from : weekStart(today), 8),
    recheck(req.user._id, today),
  ]);
  res.json({ ...view, changes, today: mark });
};

// PUT /api/availability { days, kind, amount, repeat, day, from }
export const saveDays = async (req, res) => {
  const today = dayKeyFrom(req.body.day);
  const { list } = await availability.saveMarks(req.user._id, { ...req.body, today });
  await respond(req, res, list);
};

// POST /api/availability/clear { days, day, from }
export const clearDays = async (req, res) => {
  const today = dayKeyFrom(req.body.day);
  const { list } = await availability.clearMarks(req.user._id, { days: req.body.days, today });
  await respond(req, res, list);
};
