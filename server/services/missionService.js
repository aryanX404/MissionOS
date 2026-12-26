// Business logic for roadmaps and daily missions.
// Controllers stay thin; the "how" lives here.

import Roadmap from "../models/Roadmap.js";
import DailyMission from "../models/DailyMission.js";
import { generateRoadmap, generateDailyMission } from "./ai/planner.js";
import { addDays, daysBetween, toDayKey } from "../utils/date.js";

const DEFAULT_PLAN_DAYS = 90;

// Days between `startDay` and the goal's deadline (min 14, default 90).
const planLength = (goal, startDay) => {
  if (!goal.deadline) return DEFAULT_PLAN_DAYS;
  return Math.max(14, daysBetween(startDay, toDayKey(goal.deadline)));
};

// Mark phases completed / active / pending based on the calendar.
const phaseStatusFor = (phase, day) => {
  if (day > phase.endDate) return "completed";
  if (day >= phase.startDate) return "active";
  return "pending";
};

// Create (or replace) a goal's roadmap, starting on `startDay`.
export const buildRoadmap = async (goal, startDay) => {
  const { result: phases, source } = await generateRoadmap(
    goal,
    planLength(goal, startDay),
  );

  // Replace the old roadmap, and today's/future missions that were built from it.
  await Roadmap.deleteMany({ goal: goal._id });
  await DailyMission.deleteMany({ goal: goal._id, day: { $gte: startDay } });

  let cursor = startDay;
  const docs = phases.map((p, i) => {
    const startDate = cursor;
    const endDate = addDays(cursor, p.durationDays - 1);
    cursor = addDays(endDate, 1);

    return {
      goal: goal._id,
      user: goal.user,
      phaseNumber: i + 1,
      order: i + 1,
      title: p.title,
      description: p.description,
      focus: p.focus,
      durationDays: p.durationDays,
      startDate,
      endDate,
      status: i === 0 ? "active" : "pending",
    };
  });

  const roadmap = await Roadmap.insertMany(docs);

  // If the user has no milestones yet, turn each phase into one,
  // so goal progress moves as phases get checked off.
  if (goal.milestones.length === 0) {
    roadmap.forEach((phase) => {
      goal.milestones.push({
        title: `Phase ${phase.phaseNumber}: ${phase.title}`,
        dueDate: new Date(`${phase.endDate}T12:00:00Z`),
      });
    });
  }

  goal.roadmapGenerated = true;
  goal.currentPhase = 1;
  goal.lastAIGeneratedAt = new Date();
  goal.syncProgress();
  await goal.save();

  return { roadmap, source };
};

// Find the phase that covers `day` (or the last one if the plan is over),
// and refresh phase statuses + goal.currentPhase while we're at it.
export const currentPhaseFor = async (goal, day) => {
  const phases = await Roadmap.find({ goal: goal._id }).sort({ order: 1 });
  if (phases.length === 0) return null;

  for (const phase of phases) {
    const status = phaseStatusFor(phase, day);
    if (phase.status !== status) {
      phase.status = status;
      await phase.save();
    }
  }

  const current =
    phases.find((p) => p.status === "active") || phases[phases.length - 1];

  if (goal.currentPhase !== current.phaseNumber) {
    goal.currentPhase = current.phaseNumber;
    await goal.save();
  }

  return current;
};

// Return the goal's mission for `day`, generating it on first request.
export const getOrCreateMission = async (goal, day, { force = false } = {}) => {
  const existing = await DailyMission.findOne({ goal: goal._id, day });
  if (existing && !force) return existing;

  const phase = await currentPhaseFor(goal, day);
  if (!phase) return null;

  const yesterday = await DailyMission.findOne({
    goal: goal._id,
    day: addDays(day, -1),
  });

  const context = {
    dayInPhase: Math.max(0, daysBetween(phase.startDate, day)),
    yesterdayCompletion: yesterday ? yesterday.completionPercentage : null,
  };

  const { result, source } = await generateDailyMission(goal, phase, context);

  const missionData = {
    user: goal.user,
    goal: goal._id,
    day,
    phaseNumber: phase.phaseNumber,
    title: result.title,
    tasks: result.tasks,
    estimatedTime:
      Math.round((result.tasks.reduce((sum, t) => sum + t.minutes, 0) / 60) * 10) / 10,
    source,
    aiGenerated: source === "openai",
  };

  if (existing) {
    existing.set(missionData);
    existing.syncStatus();
    return existing.save();
  }

  try {
    return await DailyMission.create(missionData);
  } catch (error) {
    // Two requests raced to create the same mission: use the one that won.
    if (error.code === 11000) return DailyMission.findOne({ goal: goal._id, day });
    throw error;
  }
};
