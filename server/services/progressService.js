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

export const targetForPhase = (phase) =>
  phase.targetTasks || Math.min(20, Math.max(6, Math.round((phase.durationDays || 14) * 0.75)));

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
    progress: Math.round((Math.min(tasksDone, total) / total) * 100),
    currentIndex,
    phaseDone,
    phaseTarget: targets[currentIndex],
  };
};

const countDoneTasks = async (goalId) => {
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
export const syncGoalProgress = async (goalId) => {
  const [tasksDone, phases] = await Promise.all([
    countDoneTasks(goalId),
    Roadmap.find({ goal: goalId }, { phaseNumber: 1, durationDays: 1, targetTasks: 1, status: 1 })
      .sort({ phaseNumber: 1 })
      .lean(),
  ]);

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
  (async () => syncGoalProgress(goalId))().catch((error) => console.error(`Goal progress update failed: ${error.message}`));
};

// Goals saved before progress was task-based get their numbers once.
export const backfillGoalProgress = async () => {
  const goals = await Goal.find({ tasksDone: null }, { _id: 1 }).lean();
  for (const g of goals) await syncGoalProgress(g._id);
  return goals.length;
};
