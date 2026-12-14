import Goal from "../models/Goal.js";
import DailyMission from "../models/DailyMission.js";
import findOwned from "../utils/findOwned.js";
import { dayKeyFrom, addDays } from "../utils/date.js";
import { getOrCreateMission } from "../services/missionService.js";
import { httpError } from "../middlewares/errorMiddleware.js";

// GET /api/missions/today?day=YYYY-MM-DD
// One mission per active goal that has a roadmap. Missions are generated
// the first time they're requested on a given day.
export const getTodayMissions = async (req, res) => {
  const day = dayKeyFrom(req.query.day);

  const goals = await Goal.find({
    user: req.user.id,
    status: "active",
    roadmapGenerated: true,
  });

  const missions = [];
  for (const goal of goals) {
    const mission = await getOrCreateMission(goal, day);
    if (mission) missions.push(mission);
  }

  // Attach goal info the UI needs (title, category) in one request.
  await DailyMission.populate(missions, { path: "goal", select: "title category priority" });

  res.json({ day, missions });
};

// GET /api/missions/goal/:goalId?day=  -> today's mission for one goal
export const getGoalMission = async (req, res) => {
  const goal = await findOwned(Goal, req.params.goalId, req.user.id);
  if (!goal.roadmapGenerated) return res.json(null);

  const mission = await getOrCreateMission(goal, dayKeyFrom(req.query.day));
  res.json(mission);
};

// GET /api/missions/history?days=30&day=
export const getMissionHistory = async (req, res) => {
  const day = dayKeyFrom(req.query.day);
  const days = Math.min(Number(req.query.days) || 30, 365);

  const missions = await DailyMission.find({
    user: req.user.id,
    day: { $gte: addDays(day, -(days - 1)), $lte: day },
  })
    .populate("goal", "title category")
    .sort({ day: -1 });

  res.json(missions);
};

// PATCH /api/missions/:id/tasks/:taskId  { completed }
export const toggleTask = async (req, res) => {
  const mission = await findOwned(DailyMission, req.params.id, req.user.id);
  const task = mission.tasks.id(req.params.taskId);
  if (!task) throw httpError(404, "Task not found.");

  task.completed = req.body.completed ?? !task.completed;
  task.completedAt = task.completed ? new Date() : null;

  mission.syncStatus();
  await mission.save();
  await mission.populate("goal", "title category priority");

  res.json(mission);
};

// POST /api/missions/:id/tasks  { title, minutes }  -> add your own task
export const addTask = async (req, res) => {
  const mission = await findOwned(DailyMission, req.params.id, req.user.id);
  if (!req.body.title?.trim()) throw httpError(400, "Task title is required.");

  mission.tasks.push({
    title: req.body.title,
    minutes: Number(req.body.minutes) || 30,
    reason: "Added by you",
  });
  mission.syncStatus();
  await mission.save();
  await mission.populate("goal", "title category priority");

  res.status(201).json(mission);
};

// POST /api/missions/:id/regenerate  -> ask the planner for a new mission
export const regenerateMission = async (req, res) => {
  const mission = await findOwned(DailyMission, req.params.id, req.user.id);
  const goal = await findOwned(Goal, mission.goal, req.user.id);

  const updated = await getOrCreateMission(goal, mission.day, { force: true });
  await updated.populate("goal", "title category priority");

  res.json(updated);
};
