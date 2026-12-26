// Business logic for roadmaps and daily missions.
// Controllers stay thin; the "how" lives here.

import Goal from "../models/Goal.js";
import Roadmap from "../models/Roadmap.js";
import DailyMission from "../models/DailyMission.js";
import { generateDailyMission, getAIStatus } from "./ai/planner.js";
import { templateRoadmap, KNOWN_TEMPLATE_TITLES } from "./ai/templatePlanner.js";
import { computeProgress, syncGoalProgress } from "./progressService.js";
import { addDays, daysBetween, toDayKey } from "../utils/date.js";

const DEFAULT_PLAN_DAYS = 90;

// Days between `startDay` and the goal's deadline (min 14, default 90).
const planLength = (goal, startDay) => {
  if (!goal.deadline) return DEFAULT_PLAN_DAYS;
  return Math.max(14, daysBetween(startDay, toDayKey(goal.deadline)));
};

// The goal's current phase, by work done (see services/progressService.js).
// Roadmaps made by an older version of the offline planner (e.g. the
// software-project phases for "Become a Robotics Engineer") are refreshed in
// place first: same dates and statuses, goal-specific titles and topics.
export const currentPhaseFor = async (goal, day) => {
  let phases = await Roadmap.find({ goal: goal._id }).sort({ order: 1 });
  if (phases.length === 0) return null;

  if (await refreshStaleRoadmap(goal, phases, day)) {
    phases = await Roadmap.find({ goal: goal._id }).sort({ order: 1 });
  }

  // Locked plans: the active milestone (the weekly loop moves it on).
  if (goal.planStatus === "locked") {
    return phases.find((p) => p.status === "active") || phases.find((p) => p.status !== "completed") || phases[phases.length - 1];
  }

  if (goal.tasksDone == null) {
    const synced = await syncGoalProgress(goal._id);
    goal.tasksDone = synced.tasksDone;
  }

  const { currentIndex } = computeProgress(phases, goal.tasksDone || 0);
  return phases[currentIndex];
};

// Run once at startup: give old template roadmaps their goal-specific phases
// now, instead of waiting for the next plan. Returns how many were updated.
export const refreshStaleRoadmaps = async () => {
  const goals = await Goal.find({ status: "active", roadmapGenerated: true });
  let count = 0;
  for (const goal of goals) {
    const phases = await Roadmap.find({ goal: goal._id }).sort({ order: 1 });
    if (await refreshStaleRoadmap(goal, phases, toDayKey())) count += 1;
  }
  return count;
};

// True when the roadmap still has the phases of a goal type the offline
// planner no longer picks for this goal.
const refreshStaleRoadmap = async (goal, phases, day) => {
  // A locked plan never changes without the user's Apply.
  if (goal.planStatus === "locked") return false;
  if (getAIStatus().provider === "openai") return false;
  const titles = phases.map((p) => p.title).join("|");
  if (!KNOWN_TEMPLATE_TITLES.has(titles)) return false;

  const fresh = templateRoadmap(goal, planLength(goal, day));
  if (fresh.map((p) => p.title).join("|") === titles) return false;

  const count = Math.min(fresh.length, phases.length);
  await Roadmap.bulkWrite(
    phases.slice(0, count).map((phase, i) => ({
      updateOne: {
        filter: { _id: phase._id },
        update: { $set: { title: fresh[i].title, description: fresh[i].description, focus: fresh[i].focus } },
      },
    })),
  );
  return true;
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
