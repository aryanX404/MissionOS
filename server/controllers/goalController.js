import Goal from "../models/Goal.js";
import Roadmap from "../models/Roadmap.js";
import DailyMission from "../models/DailyMission.js";
import findOwned from "../utils/findOwned.js";
import pick from "../utils/pick.js";
import { dayKeyFrom, dayKeyInZone, isDayKey, hourInZone, DEFAULT_TIMEZONE } from "../utils/date.js";
import WeekPlan from "../models/WeekPlan.js";
import PlanVersion from "../models/PlanVersion.js";
import { currentPhaseFor } from "../services/missionService.js";
import * as plans from "../services/planService.js";
import * as chat from "../services/goalChatService.js";
import * as weeks from "../services/weekLoopService.js";
import GoalChatMessage from "../models/GoalChatMessage.js";
import { roadmapMonths, weekDays } from "../services/roadmapService.js";
import { checkReality } from "../services/realityService.js";
import { syncGoalProgress, targetForPhase } from "../services/progressService.js";
import { httpError } from "../middlewares/errorMiddleware.js";

// Fields a user may set on a goal.
const GOAL_FIELDS = [
  "title",
  "description",
  "category",
  "priority",
  "deadline",
  "status",
  "progress",
  "estimatedDailyHours",
  "startingLevel",
  "doneLooksLike",
];

// Express 5 forwards errors thrown in async handlers to errorHandler,
// so these controllers don't need try/catch blocks.

// Step 1 of goal setup: a draft goal (title + the user's own words). The plan
// comes in steps 2-6 (/intake/...) and daily tasks start once it's locked.
export const createGoal = async (req, res) => {
  if (!String(req.body.title || "").trim()) throw httpError(400, "What's your goal? Add a title.");
  const goal = await Goal.create({
    // Categories are hidden in the UI for now; the model still needs one.
    category: "longTerm",
    ...pick(req.body, ["title", "description", "priority", "deadline", "estimatedDailyHours"]),
    planStatus: "draft",
    user: req.user.id,
  });
  res.status(201).json(goal);
};

const today = (req) => (isDayKey(req.body?.day) ? req.body.day : isDayKey(req.query?.day) ? req.query.day : dayKeyInZone(req.user.timezone));

// ---------------- Goal setup (steps 2-6) ----------------

// POST /goals/:id/intake/questions -> { questions, suggestedHoursPerDay, source }
export const intakeQuestions = async (req, res) => {
  const goal = await findOwned(Goal, req.params.id, req.user.id);
  const { data, source } = await plans.levelQuestions(goal, today(req));
  res.json({ ...data, source });
};

// PUT /goals/:id/intake/level { answers: [{ question, answers }], other }
export const intakeLevel = async (req, res) => {
  const goal = await findOwned(Goal, req.params.id, req.user.id);
  res.json(await plans.saveLevel(goal, req.body));
};

// POST /goals/:id/intake/smart/questions -> { questions, doneOptions, suggestedWeeks, source }
export const intakeSmartQuestions = async (req, res) => {
  const goal = await findOwned(Goal, req.params.id, req.user.id);
  const { data, source } = await plans.smartQuestions(goal, today(req));
  res.json({ ...data, source });
};

// PUT /goals/:id/intake/smart { answers: [{ aspect, question, answers }], doneLooksLike }
export const intakeSmart = async (req, res) => {
  const goal = await findOwned(Goal, req.params.id, req.user.id);
  res.json(await plans.saveSmart(goal, req.body));
};

// POST /goals/:id/intake/feasibility { deadline, hoursPerDay, day } -> feasibility
// Doesn't save the deadline or hours: the user picks what to keep, then PATCHes the goal.
export const intakeFeasibility = async (req, res) => {
  const goal = await findOwned(Goal, req.params.id, req.user.id);
  const deadline = isDayKey(req.body.deadline) ? req.body.deadline : null;
  res.json(await plans.feasibilityFor(goal, { deadline, hoursPerDay: req.body.hoursPerDay, day: today(req) }));
};

// POST /goals/:id/intake/plan -> goal with smart + draftPlan (milestones + first week)
export const intakePlan = async (req, res) => {
  const goal = await findOwned(Goal, req.params.id, req.user.id);
  res.json(await plans.proposePlan(goal, today(req)));
};

// PUT /goals/:id/intake/draft { milestones, firstWeek, smart } -> goal (step 6 edits)
export const intakeDraft = async (req, res) => {
  const goal = await findOwned(Goal, req.params.id, req.user.id);
  res.json(await plans.saveDraft(goal, req.body));
};

// ---------------- The locked plan ----------------

// POST /goals/:id/plan/lock -> { goal, roadmap }
export const lockPlan = async (req, res) => {
  const goal = await findOwned(Goal, req.params.id, req.user.id);
  res.json(await plans.lockPlan(goal, today(req)));
};

// GET /goals/:id/plan -> { roadmap, months, days, week, versions, ... } for the goal page
export const getPlan = async (req, res) => {
  const goal = await findOwned(Goal, req.params.id, req.user.id);
  const day = today(req);
  await currentPhaseFor(goal, day);
  // A locked plan's week card (the same as Today's): proposal, week end, or this week.
  const card =
    goal.planStatus === "locked" && goal.status === "active"
      ? await weeks.weekCardFor(goal, day, hourInZone(req.user.timezone || DEFAULT_TIMEZONE)).catch(() => null)
      : null;
  const [roadmap, week, versions, fresh, months, days] = await Promise.all([
    Roadmap.find({ goal: goal._id }).sort({ order: 1 }),
    plans.currentWeek(goal._id, day),
    PlanVersion.countDocuments({ goal: goal._id }),
    Goal.findById(goal._id, { progress: 1, celebrate: 1 }).lean(),
    roadmapMonths(goal, day),
    weekDays(goal._id, day),
  ]);
  res.json({ roadmap, months, days, week, versions, card, progress: fresh.progress, celebrate: fresh.celebrate || null });
};

// POST /goals/:id/plan/weeks -> { roadmap, months }
// Fills in the weeks of milestones that have no outline yet.
export const fillWeeks = async (req, res) => {
  const goal = await findOwned(Goal, req.params.id, req.user.id);
  if (!goal.roadmapGenerated) throw httpError(409, "Finish setting up this goal first.");
  const roadmap = await plans.fillWeeks(goal, today(req));
  res.json({ roadmap, months: await roadmapMonths(goal, today(req)) });
};

// POST /goals/:id/plan/apply { milestones, baseVersion, reason } -> { goal, roadmap, version, changes }
export const applyPlan = async (req, res) => {
  const goal = await findOwned(Goal, req.params.id, req.user.id);
  const result = await plans.applyPlan(goal, today(req), req.body);
  await recheck(result.goal, today(req), req.body);
  res.json(result);
};

// A new deadline or hours/day changes the "at this pace" check too.
const recheck = async (goal, day, body) => {
  if ((body.deadline || body.hoursPerDay) && goal.roadmapGenerated) {
    goal.reality = await checkReality(goal, day, { force: true });
  }
};

// ---- The week ----------------------------------------------------------------

// POST /goals/:id/weeks/:weekId/accept { focus?, targets? } -> week
export const weekAccept = async (req, res) => {
  const goal = await findOwned(Goal, req.params.id, req.user.id);
  res.json(await weeks.acceptWeek(goal, req.params.weekId, req.body));
};

// PATCH /goals/:id/weeks/:weekId/targets/:index { done } -> { week, progress }
export const weekTarget = async (req, res) => {
  const goal = await findOwned(Goal, req.params.id, req.user.id);
  res.json(await weeks.tickTarget(goal, req.params.weekId, req.params.index, req.body.done !== false));
};

// GET /goals/:id/weeks/:weekId/extend -> what "Extend one more week" would change
export const weekExtendPreview = async (req, res) => {
  const goal = await findOwned(Goal, req.params.id, req.user.id);
  const week = await WeekPlan.findOne({ _id: req.params.weekId, goal: goal._id });
  if (!week) throw httpError(404, "That week doesn't exist.");
  res.json(await weeks.extendPreview(goal, week));
};

// POST /goals/:id/weeks/:weekId/end { choice: extend | moveOn, day }
export const weekEnd = async (req, res) => {
  const goal = await findOwned(Goal, req.params.id, req.user.id);
  res.json(await weeks.endWeek(goal, req.params.weekId, req.body.choice, today(req)));
};

// POST /goals/:id/celebrate/seen
export const celebrateSeen = async (req, res) => {
  const goal = await findOwned(Goal, req.params.id, req.user.id);
  await weeks.dismissCelebrate(goal);
  res.json({ ok: true });
};

// ---- Review chat ------------------------------------------------------------

// GET /goals/:id/chat -> messages, oldest first
export const chatMessages = async (req, res) => {
  const goal = await findOwned(Goal, req.params.id, req.user.id);
  res.json(await chat.listMessages(goal));
};

// POST /goals/:id/chat { message, day } -> [userMessage, reply]
export const chatSend = async (req, res) => {
  const goal = await findOwned(Goal, req.params.id, req.user.id);
  res.status(201).json(await chat.sendMessage(goal, today(req), req.body.message));
};

// POST /goals/:id/chat/:messageId/apply { day } -> { goal, roadmap?, version?, message }
export const chatApply = async (req, res) => {
  const goal = await findOwned(Goal, req.params.id, req.user.id);
  const result = await chat.applyMessage(goal, today(req), req.params.messageId);
  await recheck(result.goal || goal, today(req), result.message.proposal);
  res.json(result);
};

// POST /goals/:id/chat/:messageId/ignore
export const chatIgnore = async (req, res) => {
  const goal = await findOwned(Goal, req.params.id, req.user.id);
  res.json(await chat.ignoreMessage(goal, req.params.messageId));
};

// GET /goals/:id/plan/versions
export const planVersions = async (req, res) => {
  const goal = await findOwned(Goal, req.params.id, req.user.id);
  res.json(await plans.listVersions(goal));
};

// POST /goals/:id/plan/versions/:version/restore { baseVersion }
export const restoreVersion = async (req, res) => {
  const goal = await findOwned(Goal, req.params.id, req.user.id);
  const result = await plans.restoreVersion(goal, today(req), { version: req.params.version, baseVersion: req.body.baseVersion });
  await recheck(result.goal, today(req), { deadline: true });
  res.json(result);
};

// GET /api/goals?category=career   (no category = all goals)
export const getGoals = async (req, res) => {
  const filter = { user: req.user.id };
  if (req.query.category) filter.category = req.query.category;

  const goals = await Goal.find(filter, { notes: 0 }).sort({ createdAt: -1 }).lean();
  res.json(goals);
};

export const getGoalById = async (req, res) => {
  const goal = await findOwned(Goal, req.params.id, req.user.id);
  res.json(goal);
};

export const updateGoal = async (req, res) => {
  const goal = await findOwned(Goal, req.params.id, req.user.id);

  goal.set(pick(req.body, GOAL_FIELDS));
  const affectsDeadline = ["deadline", "estimatedDailyHours", "startingLevel"].some((f) => goal.isModified(f));
  // Still in setup: the proposed plan was made for the old timeline.
  if (goal.planStatus !== "locked" && ["deadline", "estimatedDailyHours"].some((f) => goal.isModified(f))) goal.draftPlan = undefined;
  goal.syncProgress();
  await goal.save();

  // A new deadline or hours/day changes the deadline check: answer with it.
  if (affectsDeadline && goal.roadmapGenerated) {
    goal.reality = await checkReality(goal, dayKeyFrom(req.body.day), { force: true });
  }
  // The feasibility verdict follows the new deadline / hours (no AI call:
  // the hours estimate is kept until the level changes).
  if (affectsDeadline && goal.feasibility?.totalHours) {
    await plans.feasibilityFor(goal, {
      deadline: goal.deadline ? dayKeyFrom(goal.deadline.toISOString().slice(0, 10)) : null,
      hoursPerDay: goal.estimatedDailyHours,
      day: today(req),
    });
  }
  res.json(goal);
};

export const deleteGoal = async (req, res) => {
  const goal = await findOwned(Goal, req.params.id, req.user.id);

  // Remove everything that belongs to this goal.
  await Roadmap.deleteMany({ goal: goal._id });
  await DailyMission.deleteMany({ goal: goal._id });
  await WeekPlan.deleteMany({ goal: goal._id });
  await PlanVersion.deleteMany({ goal: goal._id });
  await GoalChatMessage.deleteMany({ goal: goal._id });
  await goal.deleteOne();

  res.json({ message: "Goal deleted.", id: goal._id });
};

// ---------------- Milestones ----------------

export const addMilestone = async (req, res) => {
  const goal = await findOwned(Goal, req.params.id, req.user.id);

  goal.milestones.push(pick(req.body, ["title", "dueDate"]));
  goal.syncProgress();
  await goal.save();

  res.status(201).json(goal);
};

export const updateMilestone = async (req, res) => {
  const goal = await findOwned(Goal, req.params.id, req.user.id);
  const milestone = goal.milestones.id(req.params.milestoneId);
  if (!milestone) throw httpError(404, "Milestone not found.");

  milestone.set(pick(req.body, ["title", "dueDate", "completed"]));
  if (req.body.completed !== undefined) {
    milestone.completedAt = req.body.completed ? new Date() : null;
  }

  goal.syncProgress();
  await goal.save();

  res.json(goal);
};

export const deleteMilestone = async (req, res) => {
  const goal = await findOwned(Goal, req.params.id, req.user.id);
  goal.milestones.pull(req.params.milestoneId);
  goal.syncProgress();
  await goal.save();

  res.json(goal);
};

// ---------------- Notes ----------------

export const addNote = async (req, res) => {
  const goal = await findOwned(Goal, req.params.id, req.user.id);
  goal.notes.unshift({ content: req.body.content });
  await goal.save();

  res.status(201).json(goal);
};

export const deleteNote = async (req, res) => {
  const goal = await findOwned(Goal, req.params.id, req.user.id);
  goal.notes.pull(req.params.noteId);
  await goal.save();

  res.json(goal);
};

// ---------------- Roadmap ----------------

// GET /api/goals/:id/roadmap?day=YYYY-MM-DD
export const getRoadmap = async (req, res) => {
  const goal = await findOwned(Goal, req.params.id, req.user.id);

  // Refreshes phase statuses for today before returning them.
  await currentPhaseFor(goal, dayKeyFrom(req.query.day));
  const roadmap = await Roadmap.find({ goal: goal._id }).sort({ order: 1 });

  res.json(roadmap);
};

// PATCH /api/goals/:id/roadmap/:phaseId/known  { item, known, day }
// "Already know this": the plan skips the item and the phase needs fewer
// tasks (its share of items known comes off its target).
export const setItemKnown = async (req, res) => {
  const goal = await findOwned(Goal, req.params.id, req.user.id);
  const phase = await Roadmap.findOne({ _id: req.params.phaseId, goal: goal._id });
  if (!phase) throw httpError(404, "Phase not found.");
  const item = String(req.body.item || "");
  if (!phase.focus.includes(item)) throw httpError(400, "That item isn't in this phase.");

  const known = new Set(phase.itemsKnown);
  if (req.body.known === false) known.delete(item);
  else known.add(item);
  phase.itemsKnown = [...known];

  const base = phase.baseTargetTasks ?? targetForPhase(phase);
  phase.baseTargetTasks = base;
  phase.targetTasks = Math.round(base * (1 - known.size / phase.focus.length));
  await phase.save();

  await syncGoalProgress(goal._id);
  const fresh = await Goal.findById(goal._id);
  fresh.reality = await checkReality(fresh, dayKeyFrom(req.body.day), { force: true });
  const roadmap = await Roadmap.find({ goal: goal._id }).sort({ order: 1 });
  res.json({ goal: fresh, roadmap });
};
