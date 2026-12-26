// What happened on each day, for the calendar and its day pages.
// The percentage comes from dayScore.js; how it is weighted stays there and
// is never sent to the browser.

import DailyMission, { taskStatus } from "../models/DailyMission.js";
import DayNote from "../models/DayNote.js";
import DayPlan from "../models/DayPlan.js";
import Goal from "../models/Goal.js";
import Habit from "../models/Habit.js";
import { dayPercent } from "./dayScore.js";
import { loadMarks, markOn } from "./availabilityService.js";
import { addDays, dayKeyInZone } from "../utils/date.js";

const loadGoals = async (userId) => {
  const goals = await Goal.find({ user: userId }, { title: 1, priority: 1, deadline: 1, status: 1, planStatus: 1, startedOn: 1, createdAt: 1 }).lean();
  return new Map(goals.map((g) => [String(g._id), g]));
};

const loadHabits = (userId) => Habit.find({ user: userId, archived: false }).sort({ createdAt: 1 }).lean();

// The day something started: a goal's plan was locked, or else the day it was
// added, in the user's own time zone.
const startDay = (item, timezone) => item.startedOn || dayKeyInZone(timezone, item.createdAt);

// A goal starts once it's set up; half-finished drafts don't count.
const isSetUp = (goal) => goal.planStatus !== "draft" || goal.status !== "active";

// On a rest day unfinished tasks don't count against the user: a percentage
// only shows when something was done anyway.
const percentOf = (missions, goals, rest) => {
  const percent = dayPercent(missions, goals);
  return rest && !percent ? null : percent;
};

// Only a mark on the day itself makes it a rest day. A weekly one may have
// been set later, and must not change how past days look.
const isRest = (plan, marks, day) => Boolean(plan?.rest) || marks.days.get(day)?.amount === "none";

// Days from..to that have something to show:
// { "2026-12-26": { percent, rest, goals: 1, habits: 2 } }
// percent is null on days without tasks; goals / habits: how many started.
export const daysOverview = async (user, from, to) => {
  const [missions, plans, marks, goals, habits] = await Promise.all([
    DailyMission.find({ user: user._id, day: { $gte: from, $lte: to } }).lean(),
    DayPlan.find({ user: user._id, day: { $gte: from, $lte: to }, rest: true }, { day: 1, rest: 1 }).lean(),
    loadMarks(user._id),
    loadGoals(user._id),
    loadHabits(user._id),
  ]);

  const days = {};
  const at = (day) => (days[day] ??= { percent: null, rest: false, goals: 0, habits: 0 });

  const planOf = new Map(plans.map((p) => [p.day, p]));
  const restOn = (day) => isRest(planOf.get(day), marks, day);
  [...planOf.keys(), ...marks.days.keys()].forEach((day) => {
    if (day >= from && day <= to && restOn(day)) at(day).rest = true;
  });

  const byDay = new Map();
  missions.forEach((m) => byDay.set(m.day, [...(byDay.get(m.day) || []), m]));
  byDay.forEach((list, day) => {
    const percent = percentOf(list, goals, restOn(day));
    if (percent != null) at(day).percent = percent;
  });

  const count = (items, key) =>
    items.forEach((item) => {
      const day = startDay(item, user.timezone);
      if (day >= from && day <= to) at(day)[key] += 1;
    });
  count([...goals.values()].filter(isSetUp), "goals");
  count(habits, "habits");

  return days;
};

const publicTask = (task) => ({
  _id: task._id,
  title: task.title,
  minutes: task.minutes,
  status: taskStatus(task),
});

// One day in full.
export const dayDetail = async (user, day) => {
  const [missions, plan, note, goals, habits, marks] = await Promise.all([
    DailyMission.find({ user: user._id, day }).lean(),
    DayPlan.findOne({ user: user._id, day }, { rest: 1, light: 1 }).lean(),
    DayNote.findOne({ user: user._id, day }, { note: 1 }).lean(),
    loadGoals(user._id),
    loadHabits(user._id),
    loadMarks(user._id),
  ]);

  const rest = isRest(plan, marks, day);
  const started = (item) => startDay(item, user.timezone);

  return {
    day,
    percent: percentOf(missions, goals, rest),
    rest,
    light: Boolean(plan?.light?.mode),
    mark: markOn(marks, day),
    note: note?.note || "",
    goals: missions
      .filter((m) => m.tasks.length)
      .map((m) => ({
        _id: m.goal,
        title: goals.get(String(m.goal))?.title || m.title,
        tasks: m.tasks.map(publicTask),
      })),
    // Habits that existed that day, or were ticked for it later.
    habits: habits
      .filter((h) => started(h) <= day || h.completions.includes(day))
      .map((h) => ({ _id: h._id, name: h.name, targetPerWeek: h.targetPerWeek, done: h.completions.includes(day) })),
    started: {
      goals: [...goals.values()].filter((g) => isSetUp(g) && started(g) === day).map((g) => ({ _id: g._id, title: g.title })),
      habits: habits.filter((h) => started(h) === day).map((h) => ({ _id: h._id, title: h.name })),
    },
  };
};

// A week in numbers, up to today: how much was done by importance, compared
// with the week before, each day's result, and the days each habit was done.
export const weekGlance = async (user, start, today) => {
  const before = addDays(start, -7);
  const end = addDays(start, 6);
  const last = end < today ? end : today;
  const [missions, days, goals, habits] = await Promise.all([
    DailyMission.find({ user: user._id, day: { $gte: before, $lte: last } }).lean(),
    daysOverview(user, before, last),
    loadGoals(user._id),
    loadHabits(user._id),
  ]);

  // Rest days with nothing done don't count, as on the calendar.
  const counted = missions.filter((m) => days[m.day]?.percent != null);
  const tasks = counted.filter((m) => m.day >= start).flatMap((m) => m.tasks.filter((t) => taskStatus(t) !== "moved"));
  const done = tasks.filter((t) => taskStatus(t) === "done");

  return {
    percent: dayPercent(counted.filter((m) => m.day >= start), goals),
    before: dayPercent(counted.filter((m) => m.day < start), goals),
    planned: tasks.length,
    done: done.length,
    minutes: done.reduce((sum, t) => sum + (t.minutes || 0), 0),
    days: Object.fromEntries(Object.entries(days).filter(([day]) => day >= start)),
    habitDays: Object.fromEntries(habits.map((h) => [h._id, h.completions.filter((d) => d >= start && d <= end)])),
  };
};

// Enough for the year of activity boxes.
export const MAX_SPAN = 371;
export const clampSpan = (from, to) => (to > addDays(from, MAX_SPAN) ? addDays(from, MAX_SPAN) : to);
