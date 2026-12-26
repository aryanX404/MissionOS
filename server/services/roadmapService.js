// Reading a goal's roadmap as months -> weeks -> days.
//   roadmapMonths  every milestone with its weeks, for the goal page
//   weekDays       this week's daily tasks, day by day, for the goal page
//   dailyBrief     where the goal is right now, for the daily planner
// Nothing here changes a plan.

import Roadmap from "../models/Roadmap.js";
import WeekPlan from "../models/WeekPlan.js";
import DailyMission, { taskStatus } from "../models/DailyMission.js";
import { weekStart } from "./habitStats.js";
import { outlineFor } from "./weekOutline.js";
import { addDays } from "../utils/date.js";

const COUNTED = ["done", "extended"]; // weeks that move a milestone on
const weeksOf = (doc) => doc.estimatedWeeks || Math.max(1, Math.round((doc.durationDays || 14) / 7));
const outlineOf = (doc) => outlineFor({ title: doc.title, items: doc.focus, estimatedWeeks: weeksOf(doc), weeks: doc.weeks });

const load = (goalId) =>
  Promise.all([Roadmap.find({ goal: goalId }).sort({ order: 1 }).lean(), WeekPlan.find({ goal: goalId }).sort({ weekStart: 1 }).lean()]);

const fromPlan = (w, status) => ({
  start: w.weekStart,
  end: addDays(w.weekStart, 6),
  focus: w.focus,
  outcome: w.result || "",
  targets: w.targets,
  targetsDone: w.targetsDone || [],
  status,
});

// Outline weeks one after the other from `start`.
const planned = (outline, start, statusOf) =>
  outline.map((w, i) => {
    const from = addDays(start, i * 7);
    const to = addDays(from, 6);
    return { start: from, end: to, focus: w.focus, outcome: w.outcome, targets: [], targetsDone: [], status: statusOf(from, to) };
  });

// A locked plan: the weeks that really happened, then the ones still planned.
const lockedWeeks = (doc, plans, day) => {
  const monday = weekStart(day);
  const mine = plans.filter((w) => String(w.milestone) === String(doc._id));
  const past = mine
    .filter((w) => w.weekStart <= monday)
    .map((w) => fromPlan(w, COUNTED.includes(w.status) ? "done" : w.weekStart === monday ? "now" : "missed"));
  if (doc.status === "completed") return past.length ? past : planned(outlineOf(doc), doc.startDate, () => "done");

  const current = past.some((w) => w.start === monday);
  const used = past.filter((w) => w.status === "done" || w.status === "now").length;
  const next = current ? addDays(monday, 7) : monday;
  const start = doc.status === "active" || !doc.startDate || doc.startDate < next ? next : doc.startDate;
  return [...past, ...planned(outlineOf(doc).slice(used), start, () => "planned")];
};

// Older goals move on by tasks, not weeks: their weeks are only a guide.
const guideWeeks = (doc, day) =>
  planned(outlineOf(doc), doc.startDate || weekStart(day), (from, to) =>
    doc.status === "completed" ? "done" : doc.status === "active" && from <= day && day <= to ? "now" : "planned",
  );

// [{ milestoneId, number, title, outcome, status, startDate, endDate, outlined, weeks }]
export const roadmapMonths = async (goal, day) => {
  const [docs, plans] = await load(goal._id);
  return docs.map((doc) => ({
    milestoneId: String(doc._id),
    number: doc.phaseNumber,
    title: doc.title,
    outcome: doc.description || "",
    status: doc.status,
    startDate: doc.startDate,
    endDate: doc.endDate,
    // False: the weeks are only the topics spread out ("Plan every week" fills them in).
    outlined: Boolean(doc.weeks?.length),
    weeks: (goal.planStatus === "locked" ? lockedWeeks(doc, plans, day) : guideWeeks(doc, day)).map((w, i) => ({ number: i + 1, ...w })),
  }));
};

// Monday to Sunday: [{ day, tasks: [{ title, minutes, status }] }]
export const weekDays = async (goalId, day) => {
  const monday = weekStart(day);
  const missions = await DailyMission.find(
    { goal: goalId, day: { $gte: monday, $lte: addDays(monday, 6) } },
    { day: 1, tasks: 1 },
  ).lean();
  const byDay = new Map(missions.map((m) => [m.day, m.tasks]));
  return Array.from({ length: 7 }, (_, i) => {
    const key = addDays(monday, i);
    return { day: key, tasks: (byDay.get(key) || []).map((t) => ({ title: t.title, minutes: t.minutes, status: taskStatus(t) })) };
  });
};

// Where a goal is today, small enough for a prompt. Every part can be null.
export const dailyBrief = async (goal, day) => {
  const [docs, plans] = await load(goal._id);
  const doc = docs.find((d) => d.status === "active") || docs.find((d) => d.status !== "completed") || null;
  const smart = goal.smart?.specific
    ? { specific: goal.smart.specific, measurable: goal.smart.measurable, achievable: goal.smart.achievable, relevant: goal.smart.relevant }
    : null;
  if (!doc) return { smart, month: null, week: null, nextWeek: null };

  const month = { title: doc.title, outcome: doc.description || "", number: doc.phaseNumber, of: docs.length, endsOn: doc.endDate || null };
  const monday = weekStart(day);
  const current = plans.find((w) => w.weekStart === monday && ["accepted", "extended"].includes(w.status));
  if (!current) return { smart, month, week: null, nextWeek: null };

  const outline = outlineOf(doc);
  const finished = plans.filter((w) => String(w.milestone) === String(doc._id) && w.weekStart < monday && COUNTED.includes(w.status)).length;
  const done = new Set(current.targetsDone || []);
  return {
    smart,
    month,
    week: {
      number: Math.min(finished + 1, outline.length),
      of: outline.length,
      focus: current.focus,
      targets: current.targets.map((text, i) => ({ text, done: done.has(i) })),
    },
    nextWeek: outline[finished + 1] || null,
  };
};
