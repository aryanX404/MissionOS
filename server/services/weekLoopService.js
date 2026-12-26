// The weekly loop for goals with a locked plan.
//
//   Monday: the week starts by itself (startWeek, before the 5 AM plan): the
//   AI turns the roadmap's outline for this week into a focus and 2-4 targets,
//   and daily tasks come from those. The user can edit the week at any time.
//   Sunday from 18:00: the coming week can already be seen and edited.
//   End of the week: all targets ticked -> the week is done. Some open -> on
//   Sunday evening the user can choose [Extend one more week] (the milestone
//   gets a week, later ones move; a new plan version, shown before confirming)
//   or [Move on]. If they don't, startWeek settles it on Monday.
//   A milestone is complete when its last week ends: Today shows the moment.
//
// Results flow up: ticked targets and finished weeks move the goal's progress
// (progressService.milestoneProgress); nothing above "this week" changes
// without the user's Apply/Confirm.

import Goal from "../models/Goal.js";
import Roadmap from "../models/Roadmap.js";
import WeekPlan from "../models/WeekPlan.js";
import DailyMission, { taskStatus } from "../models/DailyMission.js";
import { proposeWeek, offlineWeek } from "../ai/goalPlanning.js";
import { applyPlan, currentList } from "./planService.js";
import { outlineFor } from "./weekOutline.js";
import { syncGoalProgress } from "./progressService.js";
import { weekStart } from "./habitStats.js";
import { addDays, isDayKey, toDayKey } from "../utils/date.js";

// Milestone dates are stored as day keys; deadlines as Dates.
const dayKey = (value) => (isDayKey(value) ? value : toDayKey(value));
import { httpError } from "../middlewares/errorMiddleware.js";
import { loadMarks, weekMarks, shareLeft, markWords } from "./availabilityService.js";

const FOLLOW_THROUGH = 0.8;
const text = (value, max) => String(value ?? "").trim().slice(0, max);

// Sunday from 18:00 looks ahead to the coming week.
export const planningWeek = (day, hour) => {
  const monday = weekStart(day);
  return day === addDays(monday, 6) && hour >= 18 ? addDays(monday, 7) : monday;
};

// The milestone the user is on: the first one not completed. Results, not
// the calendar, move it on (a missed fortnight doesn't skip a milestone).
export const milestoneFor = (list) => list.find((m) => m.status !== "completed") || list[list.length - 1] || null;

// Finished weeks of a milestone (lapsed ones don't count).
const weeksDone = (goalId, milestoneId) =>
  WeekPlan.countDocuments({ goal: goalId, milestone: milestoneId, status: { $in: ["done", "extended"] } });

// After a milestone finishes (early or late), the rest keep their lengths
// and run on from the next Monday. Dates only: no content changes.
const redateFrom = async (list, index, monday) => {
  let cursor = monday;
  await Promise.all(
    list.slice(index).map((m) => {
      const start = cursor;
      const end = addDays(start, m.estimatedWeeks * 7 - 1);
      cursor = addDays(end, 1);
      return Roadmap.updateOne({ _id: m.milestoneId }, { $set: { startDate: start, endDate: end } });
    }),
  );
};

const openTargets = (week) => week.targets.filter((_, i) => !(week.targetsDone || []).includes(i));

// ---- Proposals -------------------------------------------------------------

const recentDone = async (goalId, day) => {
  const missions = await DailyMission.find({ goal: goalId, day: { $gte: addDays(day, -10), $lt: day } }, { tasks: 1 }).lean();
  return missions.flatMap((m) => m.tasks.filter((t) => taskStatus(t) === "done").map((t) => t.title)).slice(-10);
};

const inFlight = new Map();

// Make the AI's proposal for `monday` (once; parallel calls share it).
const createProposal = (goal, monday, day, lastWeek, status = "proposed") => {
  const key = `${goal._id}:${monday}`;
  if (inFlight.has(key)) return inFlight.get(key);
  const job = (async () => {
    const list = await currentList(goal._id);
    const m = milestoneFor(list);
    if (!m) return null;
    const weekNumber = (await weeksDone(goal._id, m.milestoneId)) + 1;
    const doc = await Roadmap.findById(m.milestoneId, { itemsDone: 1, itemsKnown: 1 }).lean();
    const input = {
      goal: goal.title,
      level: goal.startingLevel || "",
      doneLooksLike: goal.doneLooksLike || "",
      milestone: {
        title: m.title,
        description: m.description,
        topics: m.items,
        covered: [...new Set([...(doc?.itemsDone || []), ...(doc?.itemsKnown || [])])],
        week: `${Math.min(weekNumber, m.estimatedWeeks)} of ${m.estimatedWeeks}`,
        isLastWeek: weekNumber >= m.estimatedWeeks,
      },
      plannedThisWeek: outlineFor(m)[Math.min(weekNumber, m.estimatedWeeks) - 1],
      smart: goal.smart?.specific ? { specific: goal.smart.specific, measurable: goal.smart.measurable } : null,
      lastWeek: lastWeek
        ? {
            focus: lastWeek.focus,
            targets: lastWeek.targets.map((t, i) => ({ target: t, done: (lastWeek.targetsDone || []).includes(i) })),
            result: lastWeek.result,
          }
        : null,
      recentDoneTasks: await recentDone(goal._id, day),
      ...(await weekHours(goal, monday)),
    };

    let data;
    let source = "offline";
    try {
      ({ data, source } = await proposeWeek(goal, day, input));
    } catch {
      // The AI is busy: a simple proposal from the milestone's topics. The
      // user sees it before accepting, and can edit it.
      data = offlineWeek(input);
    }
    try {
      return await WeekPlan.create({
        user: goal.user,
        goal: goal._id,
        milestone: m.milestoneId,
        weekStart: monday,
        focus: text(data.focus, 60),
        targets: data.targets.map((t) => text(t, 140)).slice(0, 4),
        status,
        source,
      });
    } catch (error) {
      if (error.code !== 11000) throw error;
      return WeekPlan.findOne({ goal: goal._id, weekStart: monday });
    }
  })().finally(() => inFlight.delete(key));
  inFlight.set(key, job);
  return job;
};

// This week's hours after the days marked on the availability calendar, and
// those days in words ("Tue 22 Dec: Exam, no time").
const weekHours = async (goal, monday) => {
  const usual = goal.estimatedDailyHours || 1;
  const marked = weekMarks(await loadMarks(goal.user), monday);
  const byDay = new Map(marked.map((m) => [m.day, m]));
  let share = 0;
  for (let i = 0; i < 7; i += 1) share += shareLeft(byDay.get(addDays(monday, i)), usual);
  return {
    hoursThisWeek: Math.round(usual * share * FOLLOW_THROUGH * 10) / 10,
    usualHoursThisWeek: Math.round(usual * 7 * FOLLOW_THROUGH * 10) / 10,
    markedDays: marked.map((m) => ({ day: m.day, what: markWords(m) })),
  };
};

// ---- Ending a week -----------------------------------------------------------

// Close a week; when it was its milestone's last week, the milestone is
// complete (and the next one starts): Today shows the moment.
const closeWeek = async (goal, week, result) => {
  week.status = "done";
  week.result = result;
  await week.save();

  const list = await currentList(goal._id);
  const m = list.find((x) => String(x.milestoneId) === String(week.milestone)) || milestoneFor(list);
  const nextMonday = addDays(week.weekStart, 7);
  // The milestone's weeks are all done: it's complete, the next one starts.
  if (m && m.status !== "completed" && (await weeksDone(goal._id, m.milestoneId)) >= m.estimatedWeeks) {
    const index = list.indexOf(m);
    const next = list[index + 1];
    await Promise.all([
      Roadmap.updateOne({ _id: m.milestoneId }, { $set: { status: "completed", endDate: addDays(nextMonday, -1) } }),
      next ? Roadmap.updateOne({ _id: next.milestoneId }, { $set: { status: "active" } }) : null,
      Goal.updateOne({ _id: goal._id }, { $set: { celebrate: { milestone: m.title, next: next?.title || "", at: new Date() } } }),
      redateFrom(list, index + 1, nextMonday),
    ]);
  }
  await syncGoalProgress(goal._id);
};

// What "Extend one more week" would do, before the user confirms.
export const extendPreview = async (goal, week) => {
  const list = await currentList(goal._id);
  const m = list.find((x) => String(x.milestoneId) === String(week.milestone)) || milestoneFor(list);
  if (!m) throw httpError(400, "This week has no milestone to extend.");
  const last = list[list.length - 1];
  const deadline = goal.deadline ? dayKey(goal.deadline) : null;
  const finishTo = addDays(dayKey(last.endDate), 7);
  return {
    milestone: { title: m.title, from: dayKey(m.endDate), to: addDays(dayKey(m.endDate), 7), weeks: m.estimatedWeeks + 1 },
    laterMilestones: list.length - 1 - list.indexOf(m),
    finishFrom: dayKey(last.endDate),
    finishTo,
    deadline,
    pastDeadline: Boolean(deadline && finishTo > deadline),
    carryOver: openTargets(week),
  };
};

const ownedWeek = async (goal, weekId) => {
  const week = await WeekPlan.findOne({ _id: weekId, goal: goal._id });
  if (!week) throw httpError(404, "That week doesn't exist.");
  return week;
};

// [Extend one more week] / [Move on anyway] for a week with open targets.
export const endWeek = async (goal, weekId, choice, day) => {
  const week = await ownedWeek(goal, weekId);
  if (week.status !== "accepted") throw httpError(409, "This week is already settled.");
  const open = openTargets(week);
  const n = week.targets.length;

  if (choice === "moveOn") {
    await closeWeek(goal, week, `Moved on with ${n - open.length} of ${n} targets`);
    return { week };
  }
  if (choice !== "extend") throw httpError(400, "Choose extend or moveOn.");

  // The milestone gets one more week: a plan change, saved as a new version.
  const list = await currentList(goal._id);
  const m = list.find((x) => String(x.milestoneId) === String(week.milestone)) || milestoneFor(list);
  // The extra week goes right after this one; the weeks planned later stay.
  const weekNumber = (await weeksDone(goal._id, m.milestoneId)) + 1;
  const weeks = m.weeks.length ? outlineFor(m) : [];
  if (weeks.length) weeks.splice(weekNumber, 0, { focus: week.focus, outcome: "Finish what was still open" });
  const result = await applyPlan(goal, day, {
    milestones: list.map((x) => (x === m ? { ...x, weeks, estimatedWeeks: Math.min(12, x.estimatedWeeks + 1) } : x)),
    baseVersion: goal.planVersion,
    reason: text(`One more week for "${week.focus}"`, 80),
  });

  week.status = "extended";
  week.result = `Extended with ${open.length} target${open.length === 1 ? "" : "s"} carried over`;
  await week.save();
  // Next week carries on with the open targets (already accepted: the user chose it).
  const next = await WeekPlan.findOneAndUpdate(
    { goal: goal._id, weekStart: addDays(week.weekStart, 7) },
    {
      $set: {
        user: goal.user,
        milestone: m.milestoneId,
        focus: week.focus,
        targets: open,
        targetsDone: [],
        status: "accepted",
        source: "extend",
        result: "",
      },
    },
    { upsert: true, new: true },
  );
  await syncGoalProgress(goal._id);
  return { week, next, version: result.version };
};

// ---- Accept, edit, tick ------------------------------------------------------

export const acceptWeek = async (goal, weekId, { focus, targets } = {}) => {
  const week = await ownedWeek(goal, weekId);
  if (!["proposed", "accepted"].includes(week.status)) throw httpError(409, "This week is already settled.");
  if (focus !== undefined) {
    const f = text(focus, 60);
    if (!f) throw httpError(400, "The week needs a focus.");
    week.focus = f;
  }
  if (targets !== undefined) {
    const list = (Array.isArray(targets) ? targets : []).map((t) => text(t, 140)).filter(Boolean).slice(0, 4);
    if (!list.length) throw httpError(400, "Add at least one target.");
    // Ticks stay on targets whose text is unchanged.
    week.targetsDone = (week.targetsDone || []).filter((i) => list[i] === week.targets[i]);
    week.targets = list;
  }
  week.status = "accepted";
  await week.save();
  await syncGoalProgress(goal._id);
  return week;
};

export const tickTarget = async (goal, weekId, index, done) => {
  const week = await ownedWeek(goal, weekId);
  const i = Number(index);
  if (!Number.isInteger(i) || i < 0 || i >= week.targets.length) throw httpError(400, "No such target.");
  if (!["accepted", "proposed"].includes(week.status)) throw httpError(409, "This week is already settled.");
  const set = new Set(week.targetsDone || []);
  if (done) set.add(i);
  else set.delete(i);
  week.targetsDone = [...set].sort();
  await week.save();
  const { progress } = await syncGoalProgress(goal._id);
  return { week, progress };
};

export const dismissCelebrate = (goal) => Goal.updateOne({ _id: goal._id }, { $unset: { celebrate: 1 } });

// ---- Starting a week ----------------------------------------------------------

// Weeks older than last week that were never settled: they lapsed
// (they don't count towards the milestone).
const lapseOld = (goalId, prevMonday) =>
  WeekPlan.updateMany(
    { goal: goalId, weekStart: { $lt: prevMonday }, status: { $in: ["accepted", "proposed"] } },
    { $set: { status: "lapsed", result: "Not reviewed" } },
  );

// Share of the week's daily tasks that got done (0 when there were none).
const taskShare = async (goalId, monday) => {
  const missions = await DailyMission.find({ goal: goalId, day: { $gte: monday, $lte: addDays(monday, 6) } }, { tasks: 1 }).lean();
  const tasks = missions.flatMap((m) => m.tasks);
  return tasks.length ? tasks.filter((t) => taskStatus(t) === "done").length / tasks.length : 0;
};

// Last week ended with open targets and the user chose nothing. A week that
// was mostly done counts, and the roadmap moves on. Otherwise it doesn't
// count: the roadmap waits, and this week comes back to the same work.
const settleOpenWeek = async (goal, week, open) => {
  const n = week.targets.length;
  const done = n - open.length;
  if (done / n >= 0.5 || (await taskShare(goal._id, week.weekStart)) >= 0.6) {
    await closeWeek(goal, week, `Moved on with ${done} of ${n} targets`);
    return;
  }
  week.status = "lapsed";
  week.result = `${done} of ${n} targets, carried into the next week`;
  await week.save();
};

const beginWeek = async (goal, day) => {
  const monday = weekStart(day);
  const prevMonday = addDays(monday, -7);
  await lapseOld(goal._id, prevMonday);
  const [prev, cur] = await Promise.all([
    WeekPlan.findOne({ goal: goal._id, weekStart: prevMonday }),
    WeekPlan.findOne({ goal: goal._id, weekStart: monday }),
  ]);

  if (prev?.status === "proposed") {
    prev.status = "lapsed";
    prev.result = "Not started";
    await prev.save();
  }
  if (prev?.status === "accepted") {
    const open = openTargets(prev);
    if (open.length) await settleOpenWeek(goal, prev, open);
    else await closeWeek(goal, prev, `All ${prev.targets.length} targets`);
  }

  const week = cur || (await createProposal(goal, monday, day, prev, "accepted"));
  if (week?.status === "proposed") {
    week.status = "accepted";
    await week.save();
  }
  return week;
};

const starting = new Map();

// Make sure this week has started, so the goal can get daily tasks: settles
// last week, then makes this week's focus and targets. Safe to call many
// times (one AI call per goal and week). Never throws: null when it failed or
// when the goal has no locked plan.
export const startWeek = (goal, day) => {
  if (goal.planStatus !== "locked" || goal.status !== "active") return Promise.resolve(null);
  const key = `${goal._id}:${weekStart(day)}`;
  if (starting.has(key)) return starting.get(key);
  const job = beginWeek(goal, day)
    .catch((error) => {
      console.warn(`Starting the week for goal ${goal._id} failed: ${error.message}`);
      return null;
    })
    .finally(() => starting.delete(key));
  starting.set(key, job);
  return job;
};

export const prepareWeeks = (goals, day) => Promise.all(goals.map((g) => startWeek(g, day)));

// ---- What Today shows ---------------------------------------------------------

// The days marked in a week, and its hours, for the card.
const weekSize = async (goal, monday) => {
  const { hoursThisWeek, usualHoursThisWeek, markedDays } = await weekHours(goal, monday);
  return { marked: markedDays, hours: hoursThisWeek, usualHours: usualHoursThisWeek };
};

// One goal's week card:
//   { type: "week", week }            this week, running
// and on Sunday from 18:00, for the coming week:
//   { type: "weekEnd", week, open }   this week has open targets: choose
//   { type: "proposal", week, upcoming }  see, edit or accept it early
// plus the goal's milestone moment, if any.
export const weekCardFor = async (goal, day, hour) => {
  const monday = planningWeek(day, hour);
  const prevMonday = addDays(monday, -7);

  if (monday === weekStart(day)) {
    const week = await startWeek(goal, day);
    return week ? { type: "week", goalId: String(goal._id), week, ...(await weekSize(goal, monday)) } : null;
  }

  await lapseOld(goal._id, prevMonday);
  let [prev, cur] = await Promise.all([
    WeekPlan.findOne({ goal: goal._id, weekStart: prevMonday }),
    WeekPlan.findOne({ goal: goal._id, weekStart: monday }),
  ]);

  // Last week ended: all ticked -> done; open targets -> the user chooses.
  if (prev && prev.status === "proposed") {
    prev.status = "lapsed";
    prev.result = "Not started";
    await prev.save();
  }
  if (prev && prev.status === "accepted") {
    const open = openTargets(prev);
    if (open.length) return { type: "weekEnd", goalId: String(goal._id), week: prev, open, sunday: true };
    await closeWeek(goal, prev, `All ${prev.targets.length} targets`);
  }

  if (!cur) cur = await createProposal(goal, monday, day, prev);
  if (!cur) return null;
  const size = await weekSize(goal, monday);
  if (cur.status === "proposed")
    return { type: "proposal", goalId: String(goal._id), week: cur, upcoming: true, ...size };
  return { type: "week", goalId: String(goal._id), week: cur, ...size };
};

// Every locked goal's card, side by side.
export const weekCards = async (goals, day, hour) => {
  const locked = goals.filter((g) => g.planStatus === "locked" && g.status === "active");
  const cards = await Promise.all(
    locked.map((g) =>
      weekCardFor(g, day, hour).catch((error) => {
        console.warn(`Week card for ${g._id} failed: ${error.message}`);
        return null;
      }),
    ),
  );
  return cards.filter(Boolean);
};

// The goals that may get daily tasks today: locked goals only with a
// started week (this week's Monday).
export const goalsWithAcceptedWeek = async (goals, day) => {
  const locked = goals.filter((g) => g.planStatus === "locked");
  if (!locked.length) return new Set();
  const weeks = await WeekPlan.find(
    { goal: { $in: locked.map((g) => g._id) }, weekStart: weekStart(day), status: { $in: ["accepted", "extended"] } },
    { goal: 1 },
  ).lean();
  return new Set(weeks.map((w) => String(w.goal)));
};
