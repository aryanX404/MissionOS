import Goal from "../models/Goal.js";
import Roadmap from "../models/Roadmap.js";
import DailyMission from "../models/DailyMission.js";
import findOwned from "../utils/findOwned.js";
import pick from "../utils/pick.js";
import { dayKeyFrom, dayKeyInZone, isDayKey } from "../utils/date.js";
import { buildRoadmap, currentPhaseFor } from "../services/missionService.js";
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
];

// Express 5 forwards errors thrown in async handlers to errorHandler,
// so these controllers don't need try/catch blocks.

export const createGoal = async (req, res) => {
  const goal = await Goal.create({
    // Categories are hidden in the UI for now; the model still needs one.
    category: "longTerm",
    ...pick(req.body, GOAL_FIELDS),
    user: req.user.id,
  });

  // Build the roadmap right away, so the goal is ready for today's plan.
  try {
    await buildRoadmap(goal, isDayKey(req.body.day) ? req.body.day : dayKeyInZone(req.user.timezone));
  } catch (error) {
    console.warn(`Roadmap for new goal failed: ${error.message}`);
  }

  res.status(201).json(goal);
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
  goal.syncProgress();
  await goal.save();

  res.json(goal);
};

export const deleteGoal = async (req, res) => {
  const goal = await findOwned(Goal, req.params.id, req.user.id);

  // Remove everything that belongs to this goal.
  await Roadmap.deleteMany({ goal: goal._id });
  await DailyMission.deleteMany({ goal: goal._id });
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

// POST /api/goals/:id/roadmap  { day }  -> (re)generate the roadmap
export const createRoadmap = async (req, res) => {
  const goal = await findOwned(Goal, req.params.id, req.user.id);
  const { roadmap, source } = await buildRoadmap(goal, dayKeyFrom(req.body.day));

  res.status(201).json({ goal, roadmap, source });
};

// GET /api/goals/:id/roadmap?day=YYYY-MM-DD
export const getRoadmap = async (req, res) => {
  const goal = await findOwned(Goal, req.params.id, req.user.id);

  // Refreshes phase statuses for today before returning them.
  await currentPhaseFor(goal, dayKeyFrom(req.query.day));
  const roadmap = await Roadmap.find({ goal: goal._id }).sort({ order: 1 });

  res.json(roadmap);
};
