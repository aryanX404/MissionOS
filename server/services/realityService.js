// Deadline reality check: is the rest of the roadmap doable by the deadline
// at the pace the user actually works?
//
//   remaining hours = each phase's estimated hours x the share not done yet
//                     (by tasks done in the phase, or items done/known)
//   pace            = hours/day x follow-through (done / planned minutes,
//                     last 14 days, 25-100 %; 100 % until there are 3 days)
//   finish          = today + remaining / pace
//
// Phases without an hour estimate (roadmaps made before estimates) get one
// from the AI once, or a rough offline one (5 hours per focus item).

import Goal from "../models/Goal.js";
import Roadmap from "../models/Roadmap.js";
import DailyMission, { taskStatus } from "../models/DailyMission.js";
import { computeProgress } from "./progressService.js";
import { estimateAnswer } from "../ai/index.js";
import { addDays, daysBetween, toDayKey } from "../utils/date.js";
import { loadMarks, lostHours } from "./availabilityService.js";
import { inBackground } from "../utils/background.js";

const HOURS_PER_ITEM = 5;
const GRACE_DAYS = 3;

const ensureEstimates = async (goal, phases, day) => {
  if (phases.every((p) => p.estimatedHours != null)) return phases;

  const answer = await estimateAnswer({
    userId: goal.user,
    day,
    input: {
      goal: goal.title,
      success: goal.description || "",
      alreadyKnow: goal.startingLevel || "",
      phases: phases.map((p) => ({ title: p.title, items: p.focus })),
    },
  });
  const hours = phases.map((p, i) => {
    const ai = answer?.hours?.[i];
    return Math.round(ai > 0 ? ai : Math.max(1, p.focus.length) * HOURS_PER_ITEM);
  });

  await Roadmap.bulkWrite(
    phases.map((p, i) => ({ updateOne: { filter: { _id: p._id }, update: { $set: { estimatedHours: hours[i] } } } })),
  );
  return phases.map((p, i) => ({ ...p, estimatedHours: hours[i] }));
};

// Share of planned minutes actually done in the last 14 days (null = too little data).
const followThrough = async (goalId, day) => {
  const missions = await DailyMission.find(
    { goal: goalId, day: { $gte: addDays(day, -14), $lt: day } },
    { tasks: 1 },
  ).lean();
  if (missions.length < 3) return null;
  const tasks = missions.flatMap((m) => m.tasks).filter((t) => taskStatus(t) !== "moved");
  const planned = tasks.reduce((s, t) => s + (t.minutes || 0), 0);
  const done = tasks.filter((t) => taskStatus(t) === "done").reduce((s, t) => s + (t.minutes || 0), 0);
  return planned ? done / planned : null;
};

// Recompute and save goal.reality. `goal` is a document or lean object.
export const checkReality = async (goal, day, { force = false } = {}) => {
  if (!force && goal.reality?.checkedDay === day) return goal.reality;

  let phases = await Roadmap.find({ goal: goal._id }).sort({ phaseNumber: 1 }).lean();
  if (!phases.length) return null;
  phases = await ensureEstimates(goal, phases, day);

  const fresh = await Goal.findById(goal._id, { tasksDone: 1, estimatedDailyHours: 1, deadline: 1, user: 1 }).lean();
  const { currentIndex, phaseDone, phaseTarget } = computeProgress(phases, fresh?.tasksDone || 0);

  const remainingHours = phases.reduce((sum, p, i) => {
    if (i < currentIndex) return sum;
    const items = p.focus?.length || 0;
    const covered = new Set([...(p.itemsDone || []), ...(p.itemsKnown || [])]).size;
    const byItems = items ? covered / items : 0;
    const byTasks = i === currentIndex && phaseTarget ? phaseDone / phaseTarget : 0;
    return sum + p.estimatedHours * (1 - Math.min(1, Math.max(byItems, byTasks)));
  }, 0);

  const hoursPerDay = fresh?.estimatedDailyHours || goal.estimatedDailyHours || 2;
  const follow = await followThrough(goal._id, day);
  const pace = hoursPerDay * (follow == null ? 1 : Math.min(1, Math.max(0.25, follow)));
  // Marked days (availability calendar) push the finish back.
  const plainDays = Math.ceil(remainingHours / pace);
  const lost = lostHours(await loadMarks(fresh?.user || goal.user), day, addDays(day, plainDays), hoursPerDay);
  const finishDay = addDays(day, plainDays + Math.ceil(lost / hoursPerDay));
  const deadline = fresh?.deadline ? toDayKey(fresh.deadline) : null;
  const daysLeft = deadline ? Math.max(1, daysBetween(day, deadline)) : null;

  const reality = {
    checkedDay: day,
    remainingHours: Math.round(remainingHours),
    finishDay,
    realistic: !deadline || daysBetween(deadline, finishDay) <= GRACE_DAYS,
    neededHoursPerDay: daysLeft ? Math.ceil((remainingHours / daysLeft) * 2) / 2 : null,
  };
  await Goal.updateOne({ _id: goal._id }, { $set: { reality } });
  return reality;
};

// For request handlers: don't make the user wait.
export const checkRealityLater = (goal, day, options) => {
  inBackground(() => checkReality(goal, day, options), (error) =>
    console.error(`Deadline check failed: ${error.message}`),
  );
};
