// Goal progress that moves when the user works.
//
// Each roadmap phase needs a number of completed tasks (`targetTasks`, about
// three quarters of its days, 6-20). Completed tasks fill the phases in order:
//   progress     = min(tasksDone, total target) / total target
//   currentPhase = the first phase that isn't full yet
// So every ticked task moves the goal by a visible 1-3 %, and a phase is
// complete when its share of tasks is done, whatever the calendar says.
// The client uses the same formula (client/src/utils/progress.js) to update
// progress instantly; keep the two in step.

import mongoose from "mongoose";
import Goal from "../models/Goal.js";
import Roadmap from "../models/Roadmap.js";
import DailyMission from "../models/DailyMission.js";
import WeekPlan from "../models/WeekPlan.js";
import { weekStart } from "./habitStats.js";
import { toDayKey } from "../utils/date.js";
import { inBackground } from "../utils/background.js";

// A locked plan's progress: milestones done, plus the current one's share,
// (weeks finished in it + this week's ticked targets) / its weeks.
//   milestones: sorted, with status; weeks: the goal's WeekPlans.
export const milestoneProgress = (milestones, weeks, day = toDayKey()) => {
  if (!milestones.length) return { progress: 0, currentIndex: 0 };
  const done = milestones.filter((m) => m.status === "completed").length;
  const currentIndex = milestones.findIndex((m) => m.status !== "completed");
  if (currentIndex === -1) return { progress: 100, currentIndex: milestones.length - 1 };
  const current = milestones[currentIndex];
  const mine = weeks.filter((w) => String(w.milestone) === String(current._id));
  const finished = mine.filter((w) => ["done", "extended"].includes(w.status)).length;
  const thisWeek = mine.find((w) => w.weekStart === weekStart(day) && w.status === "accepted");
  const weekShare = thisWeek?.targets.length ? (thisWeek.targetsDone || []).length / thisWeek.targets.length : 0;
  const share = Math.min(1, (finished + weekShare) / Math.max(1, current.estimatedWeeks || 1));
  return { progress: Math.round(((done + share) / milestones.length) * 100), currentIndex };
};

// targetTasks can be 0: every item of the phase is "already known".
export const targetForPhase = (phase) =>
  phase.targetTasks != null ? phase.targetTasks : Math.min(20, Math.max(6, Math.round((phase.durationDays || 14) * 0.75)));

// phases: sorted by phaseNumber. Returns { progress, currentIndex, phaseDone, phaseTarget }.
export const computeProgress = (phases, tasksDone = 0) => {
  if (!phases.length) return { progress: 0, currentIndex: 0, phaseDone: 0, phaseTarget: 0 };

  const targets = phases.map(targetForPhase);
  const total = targets.reduce((a, b) => a + b, 0);
  let left = Math.max(0, tasksDone);
  let currentIndex = phases.length - 1;
  let phaseDone = targets[currentIndex];

  for (let i = 0; i < targets.length; i += 1) {
    if (left < targets[i]) {
      currentIndex = i;
      phaseDone = left;
      break;
    }
    left -= targets[i];
  }

  return {
    progress: total ? Math.round((Math.min(tasksDone, total) / total) * 100) : 100,
    currentIndex,
    phaseDone,
    phaseTarget: targets[currentIndex],
  };
};

// All finished tasks of a goal, from every plan it has had.
export const countDoneTasks = async (goalId) => {
  const [row] = await DailyMission.aggregate([
    { $match: { goal: new mongoose.Types.ObjectId(String(goalId)) } },
    { $unwind: "$tasks" },
    { $match: { $or: [{ "tasks.status": "done" }, { "tasks.completed": true }] } },
    { $count: "n" },
  ]);
  return row?.n || 0;
};

// Recount a goal's finished tasks and update its progress, current phase and
// phase statuses. Runs after the response is sent, so it never slows a tick.
export const syncGoalProgress = async (goalId, day = toDayKey()) => {
  const [allDone, goal, phases] = await Promise.all([
    countDoneTasks(goalId),
    Goal.findById(goalId, { tasksBase: 1, planStatus: 1 }).lean(),
    Roadmap.find({ goal: goalId }, { phaseNumber: 1, durationDays: 1, targetTasks: 1, status: 1 })
      .sort({ phaseNumber: 1 })
      .lean(),
  ]);

  // Progress counts from when the current plan was locked.
  const tasksDone = Math.max(0, allDone - (goal?.tasksBase || 0));

  // Locked plans: milestones move with the weekly loop, not task counts.
  if (goal?.planStatus === "locked" && phases.length) {
    const full = await Roadmap.find({ goal: goalId }, { status: 1, estimatedWeeks: 1, phaseNumber: 1 }).sort({ order: 1 }).lean();
    const weeks = await WeekPlan.find({ goal: goalId }, { milestone: 1, status: 1, weekStart: 1, targets: 1, targetsDone: 1 }).lean();
    const { progress, currentIndex } = milestoneProgress(full, weeks, day);
    // Exactly one active milestone: the first one not completed.
    const ops = full
      .map((m, i) => ({ m, status: m.status === "completed" ? "completed" : i === currentIndex ? "active" : "pending" }))
      .filter(({ m, status }) => m.status !== status)
      .map(({ m, status }) => ({ updateOne: { filter: { _id: m._id }, update: { $set: { status } } } }));
    await Promise.all([
      Goal.updateOne({ _id: goalId }, { $set: { tasksDone, progress, currentPhase: full[currentIndex]?.phaseNumber || 1 } }),
      ops.length ? Roadmap.bulkWrite(ops) : null,
    ]);
    return { tasksDone, progress };
  }
  const { progress, currentIndex } = computeProgress(phases, tasksDone);
  const ops = phases
    .map((p, i) => ({ p, status: i < currentIndex ? "completed" : i === currentIndex ? "active" : "pending" }))
    .filter(({ p, status }) => p.status !== status)
    .map(({ p, status }) => ({ updateOne: { filter: { _id: p._id }, update: { $set: { status } } } }));

  await Promise.all([
    Goal.updateOne(
      { _id: goalId },
      { $set: { tasksDone, ...(phases.length ? { progress, currentPhase: phases[currentIndex].phaseNumber } : {}) } },
    ),
    ops.length ? Roadmap.bulkWrite(ops) : null,
  ]);

  return { tasksDone, progress };
};

// Fire-and-forget version for request handlers.
export const syncGoalProgressLater = (goalId) => {
  if (!goalId) return;
  inBackground(() => syncGoalProgress(goalId), (error) => console.error(`Goal progress update failed: ${error.message}`));
};

// Goals saved before progress was task-based get their numbers once.
export const backfillGoalProgress = async () => {
  const goals = await Goal.find({ tasksDone: null }, { _id: 1 }).lean();
  for (const g of goals) await syncGoalProgress(g._id);
  return goals.length;
};

// Progress the way the Today and goal pages show it: completed tasks spread
// over the roadmap phases (services/progressService.js). One source everywhere.
export const liveProgress = async (goals) => {
  const phases = await Roadmap.find(
    { goal: { $in: goals.map((g) => g._id) } },
    { goal: 1, phaseNumber: 1, title: 1, focus: 1, itemsDone: 1, itemsKnown: 1, durationDays: 1, targetTasks: 1, status: 1 },
  )
    .sort({ phaseNumber: 1 })
    .lean();
  const byGoal = new Map();
  phases.forEach((p) => byGoal.set(String(p.goal), [...(byGoal.get(String(p.goal)) || []), p]));
  return new Map(
    goals.map((g) => {
      const list = byGoal.get(String(g._id)) || [];
      if (!list.length) return [String(g._id), { progress: g.progress || 0, phase: null, phaseCount: 0 }];
      // Locked plans: the saved milestone progress and the active milestone.
      if (g.planStatus === "locked") {
        const phase = list.find((p) => p.status === "active") || list.find((p) => p.status !== "completed") || list[list.length - 1];
        return [String(g._id), { progress: g.progress || 0, phase, phaseCount: list.length }];
      }
      const p = computeProgress(list, g.tasksDone || 0);
      return [String(g._id), { progress: p.progress, phase: list[p.currentIndex], phaseCount: list.length }];
    }),
  );
};
