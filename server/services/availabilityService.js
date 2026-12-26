// The availability calendar: days with no time, a little, or half the usual.
//
// Effects:
//   - today: "No time" -> no tasks (open planned tasks move on);
//     "A little" -> about 20 minutes in all; "Half" -> half the usual time.
//   - weekly sizing: the AI proposes the week for the hours really free, and
//     the week card names the marked days.
//   - feasibility: lost hours between today and the deadline count against
//     the verdict and the finish day. When a verdict gets worse the user gets
//     choices (move the deadline, talk it through, keep as is), never a
//     silent change.

import Availability, { KINDS, AMOUNTS, LABEL_MAX } from "../models/Availability.js";
import Goal from "../models/Goal.js";
import WeekPlan from "../models/WeekPlan.js";
import DailyMission, { setTaskStatus, taskStatus } from "../models/DailyMission.js";
import { addDays, daysBetween, isDayKey } from "../utils/date.js";
import { weekStart } from "./habitStats.js";
import { httpError } from "../middlewares/errorMiddleware.js";

export const LITTLE_MINUTES = 20;
const MAX_DAYS = 120;

// 1 = Monday ... 7 = Sunday
export const isoWeekday = (day) => new Date(`${day}T12:00:00Z`).getUTCDay() || 7;

const KIND_WORDS = { event: "Event", travel: "Travel", exam: "Exam", sick: "Sick / rest", other: "Busy" };
const AMOUNT_WORDS = { none: "no time", little: "a little time", half: "half your usual time" };
export const markWords = (mark) => `${mark.label || KIND_WORDS[mark.kind]}, ${AMOUNT_WORDS[mark.amount]}`;

// Share of the usual time left on a marked day (hoursPerDay: the usual).
export const shareLeft = (mark, hoursPerDay = 1) => {
  if (!mark) return 1;
  if (mark.amount === "none") return 0;
  if (mark.amount === "half") return 0.5;
  return Math.min(1, LITTLE_MINUTES / 60 / Math.max(0.25, hoursPerDay));
};

const publicMark = (doc, repeat) => ({ kind: doc.kind, label: doc.label || "", amount: doc.amount, repeat });

// All of a user's marks: { days: Map(day -> mark), weekly: Map(weekday -> mark) }
export const loadMarks = async (userId) => {
  const docs = await Availability.find({ user: userId }, { key: 1, kind: 1, label: 1, amount: 1 }).lean();
  const days = new Map();
  const weekly = new Map();
  docs.forEach((d) => {
    if (d.key.startsWith("w")) weekly.set(Number(d.key.slice(1)), publicMark(d, true));
    else days.set(d.key, publicMark(d, false));
  });
  return { days, weekly };
};

export const markOn = (marks, day) => marks.days.get(day) || marks.weekly.get(isoWeekday(day)) || null;

export const markFor = async (userId, day) => markOn(await loadMarks(userId), day);

// { day -> mark } for every marked day from..to (inclusive).
export const marksBetween = (marks, from, to) => {
  const out = {};
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const mark = markOn(marks, d);
    if (mark) out[d] = mark;
  }
  return out;
};

// Hours lost to marked days from `from` to `to` (exclusive) at hoursPerDay.
export const lostHours = (marks, from, to, hoursPerDay) => {
  if (!to || to <= from || (!marks.days.size && !marks.weekly.size)) return 0;
  let lost = 0;
  const span = Math.min(daysBetween(from, to), 3 * 366);
  for (let i = 0; i < span; i += 1) {
    const d = addDays(from, i);
    const mark = markOn(marks, d);
    if (mark) lost += hoursPerDay * (1 - shareLeft(mark, hoursPerDay));
  }
  return lost;
};

// One week's marked days, for the week card and the weekly proposal.
export const weekMarks = (marks, monday) =>
  Object.entries(marksBetween(marks, monday, addDays(monday, 6))).map(([day, mark]) => ({ day, ...mark }));

// ---- Saving -------------------------------------------------------------------

const clean = (days, today) => {
  const list = [...new Set((Array.isArray(days) ? days : []).filter(isDayKey))].filter((d) => d >= today).sort();
  if (!list.length) throw httpError(400, "Pick at least one day from today on.");
  if (list.length > MAX_DAYS) throw httpError(400, "That's too many days at once.");
  return list;
};

// Today's open planned tasks move to the next day when today has no time.
const clearToday = async (userId, day) => {
  const missions = await DailyMission.find({ user: userId, day });
  await Promise.all(
    missions.map((m) => {
      const open = m.tasks.filter((t) => !t.addedByUser && taskStatus(t) === "todo");
      if (!open.length) return null;
      open.forEach((t) => setTaskStatus(t, "moved"));
      return m.save();
    }),
  );
};

const reopenToday = async (userId, day) => {
  await DailyMission.deleteMany({ user: userId, day, tasks: { $size: 0 } });
  const missions = await DailyMission.find({ user: userId, day });
  if (missions.some((m) => m.tasks.some((t) => !t.addedByUser && taskStatus(t) === "todo"))) return; // it wasn't cleared
  await Promise.all(
    missions.map((m) => {
      m.tasks.filter((t) => taskStatus(t) === "moved").forEach((t) => setTaskStatus(t, "todo"));
      return m.save();
    }),
  );
};

// A week still waiting for Accept is proposed again for the new hours.
const reproposeWeeks = (userId, days) =>
  WeekPlan.deleteMany({ user: userId, status: "proposed", weekStart: { $in: [...new Set(days.map(weekStart))] } });

// PUT: mark days (or every week on their weekdays).
export const saveMarks = async (userId, { days, kind, label, amount, repeat = false, today }) => {
  if (!KINDS.includes(kind)) throw httpError(400, "Choose what's happening.");
  if (!AMOUNTS.includes(amount)) throw httpError(400, "Choose how much time you have.");
  const list = clean(days, today);
  const words = kind === "other" && typeof label === "string" ? label.replace(/\s+/g, " ").trim().slice(0, LABEL_MAX) : "";
  const keys = repeat ? [...new Set(list.map((d) => `w${isoWeekday(d)}`))] : list;
  await Availability.bulkWrite(
    keys.map((key) => ({
      updateOne: { filter: { user: userId, key }, update: { $set: { kind, label: words, amount } }, upsert: true },
    })),
  );
  // The chosen days take the weekly mark (one-day marks on other dates of
  // those weekdays stay: a one-day mark wins on its own day).
  if (repeat) await Availability.deleteMany({ user: userId, key: { $in: list } });
  const touchesToday = list.includes(today) || (repeat && keys.includes(`w${isoWeekday(today)}`));
  return { list, touchesToday };
};

// Clear marks on these days (and the weekly mark of any that repeat).
export const clearMarks = async (userId, { days, today }) => {
  const list = clean(days, today);
  const marks = await loadMarks(userId);
  const keys = new Set(list);
  list.forEach((d) => {
    if (!marks.days.has(d) && marks.weekly.has(isoWeekday(d))) keys.add(`w${isoWeekday(d)}`);
  });
  await Availability.deleteMany({ user: userId, key: { $in: [...keys] } });
  return { list };
};

// After a change: weeks waiting for Accept are proposed again; a "No time"
// today removes today's open tasks.
export const afterChange = async (userId, list, today) => {
  await reproposeWeeks(userId, list);
  const mark = await markFor(userId, today);
  if (mark?.amount === "none") await clearToday(userId, today);
  // Today has time again: the tasks that moved come back, and empty plans are
  // made afresh on the next open. (A weekly mark on today's weekday counts too.)
  else if (list.some((d) => d === today || isoWeekday(d) === isoWeekday(today))) await reopenToday(userId, today);
  return mark;
};

// The calendar's view: marks from `from` for `weeks` weeks.
export const calendarView = async (userId, from, weeks = 8) => {
  const marks = await loadMarks(userId);
  const to = addDays(from, weeks * 7 - 1);
  return {
    from,
    to,
    days: marksBetween(marks, from, to),
    weekly: Object.fromEntries([...marks.weekly.entries()].map(([w, m]) => [w, m])),
  };
};

// Locked goals whose verdict got worse, for the "what now?" choices.
export const goalsToRecheck = (userId) =>
  Goal.find({ user: userId, status: "active", planStatus: "locked" });
