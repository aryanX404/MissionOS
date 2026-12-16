import mongoose from "mongoose";
import Goal from "../models/Goal.js";
import User from "../models/User.js";
import Habit from "../models/Habit.js";
import Roadmap from "../models/Roadmap.js";
import DayNote from "../models/DayNote.js";
import DayPlan from "../models/DayPlan.js";
import { publicMidday, middayDue } from "../services/middayService.js";
import DailyMission from "../models/DailyMission.js";
import findOwned from "../utils/findOwned.js";
import { dayKeyFrom, addDays, isDayKey, isValidTimeZone } from "../utils/date.js";
import { ensureDailyPlan, regenerateGoalPlan, upgradeOldPlans } from "../services/dailyPlanService.js";
import { activityStreak } from "../services/statsService.js";
import { habitStats } from "../services/habitStats.js";
import { syncGoalProgressLater, targetForPhase } from "../services/progressService.js";
import { startTimer } from "../utils/timing.js";
import { httpError } from "../middlewares/errorMiddleware.js";

const GOAL_FIELDS = "title description progress deadline estimatedDailyHours category tasksDone currentPhase";
const GOAL_PROJECTION = Object.fromEntries(GOAL_FIELDS.split(" ").map((f) => [f, 1]));

// The browser sends its time zone; remember it so the 6 AM job uses it.
const rememberTimeZone = async (user, tz) => {
  if (isValidTimeZone(tz) && user.timezone !== tz) {
    user.timezone = tz;
    await User.updateOne({ _id: user._id }, { timezone: tz });
  }
};


// Attach each mission's goal (from goals already loaded) instead of populate(),
// which would cost a second round trip. Missions of paused goals are dropped.
const withGoals = (missions, goals) => {
  const byId = new Map(goals.map((g) => [String(g._id), g]));
  return missions.map((m) => ({ ...m, goal: byId.get(String(m.goal)) })).filter((m) => m.goal);
};

// GET /api/missions/today?day=YYYY-MM-DD&tz=Area/City
// Everything the Today page needs, in one round trip to the database:
// goals (with their phases, for instant progress), today's plan, habits,
// the streak and the end-of-day note.
// The first open of the day makes the plan (AI, or the offline planner);
// after that this is only a read. Never two plans per day: see ensureDailyPlan.
export const getTodayMissions = async (req, res) => {
  const timer = startTimer(res, "today");
  const day = dayKeyFrom(req.query.day);
  const userId = req.user._id;
  const readPlan = () => DailyMission.find({ user: userId, day }).lean();

  const [goals, saved, habits, phases, note, activity, dayPlanFound] = await timer.step(
    "db-read",
    Promise.all([
      Goal.find({ user: userId, status: "active" }, GOAL_PROJECTION).sort({ createdAt: 1 }).lean(),
      readPlan(),
      Habit.find({ user: userId, archived: false }).sort({ createdAt: 1 }).lean(),
      Roadmap.find({ user: userId }, { goal: 1, phaseNumber: 1, title: 1, durationDays: 1, targetTasks: 1 })
        .sort({ phaseNumber: 1 })
        .lean(),
      DayNote.findOne({ user: userId, day }, { note: 1 }).lean(),
      // The streak also counts archived habits' history.
      activityStreak(userId, day),
      DayPlan.findOne({ user: userId, day }, { message: 1, midday: 1 }).lean(),
      rememberTimeZone(req.user, req.query.tz),
    ]),
  );

  let missions = saved;
  const planned = new Set(saved.map((m) => String(m.goal)));
  let dayPlan = dayPlanFound;
  if (goals.some((g) => !planned.has(String(g._id)))) {
    await timer.step("make-plan", ensureDailyPlan(userId, day));
    [missions, dayPlan] = await Promise.all([readPlan(), DayPlan.findOne({ user: userId, day }).lean()]);
  }
  if (await upgradeOldPlans(withGoals(missions, goals))) missions = await readPlan();

  // Phases per goal, so the client can move progress the moment a task is ticked.
  const phasesByGoal = new Map();
  phases.forEach((p) => {
    const list = phasesByGoal.get(String(p.goal)) || [];
    list.push({ phaseNumber: p.phaseNumber, title: p.title, target: targetForPhase(p) });
    phasesByGoal.set(String(p.goal), list);
  });
  const goalsOut = goals.map((g) => ({ ...g, phases: phasesByGoal.get(String(g._id)) || [] }));

  timer.done();
  res.json({
    day,
    waiting: false,
    message: dayPlan?.message || "",
    middayDue: middayDue(req.user),
    midday: publicMidday(dayPlan),
    goals: goalsOut,
    missions: withGoals(missions, goalsOut),
    habits: habits.map((h) => habitStats(h, day)),
    streak: activity.streak,
    activeToday: activity.activeToday,
    note: note?.note || "",
  });
};

// POST /api/missions/today/plan { day }  -> make today's plan now (before 06:00)
export const planToday = async (req, res) => {
  const day = dayKeyFrom(req.body.day);
  await ensureDailyPlan(req.user._id, day);
  const missions = await DailyMission.find({ user: req.user._id, day }).populate("goal", GOAL_FIELDS).lean();
  res.json({ day, missions: missions.filter((m) => m.goal) });
};

// GET /api/missions/goal/:goalId?day=  -> today's mission for one goal (read only)
export const getGoalMission = async (req, res) => {
  const day = dayKeyFrom(req.query.day);
  const readMission = () => DailyMission.findOne({ goal: req.params.goalId, user: req.user._id, day }).lean();

  const [goal, found] = await Promise.all([
    Goal.findOne({ _id: req.params.goalId, user: req.user._id }, { status: 1 }).lean(),
    readMission(),
  ]);
  if (!goal) throw httpError(404, "Goal not found.");

  let mission = found;
  if (!mission && goal.status === "active") {
    await ensureDailyPlan(req.user._id, day);
    mission = await readMission();
  }

  res.json(mission);
};

// GET /api/missions/history?days=30&day=
export const getMissionHistory = async (req, res) => {
  const day = dayKeyFrom(req.query.day);
  const days = Math.min(Number(req.query.days) || 30, 365);

  const missions = await DailyMission.find({
    user: req.user._id,
    day: { $gte: addDays(day, -(days - 1)), $lte: day },
  })
    .populate("goal", "title category")
    .sort({ day: -1 })
    .lean();

  res.json(missions);
};

// After the response: recalculate the mission's % and the goal's progress.
// (async, so even a synchronous throw ends up in .catch and never reaches
// the error handler after the response has gone.)
const syncLater = (missionId, goalId) => {
  (async () => DailyMission.syncStats(missionId))().catch((error) =>
    console.error(`Mission stats update failed for ${missionId}: ${error.message}`),
  );
  syncGoalProgressLater(goalId);
};

const TASK_STATUSES = ["todo", "done", "skipped", "moved"];

// PATCH /api/missions/:id/tasks/:taskId  { status: "todo" | "done" | "skipped" | "moved" }
// (the older { completed: true/false } still works)
// One atomic update, no populate: the UI has already updated itself.
export const toggleTask = async (req, res) => {
  const timer = startTimer(res, "tick");
  let status = req.body.status;
  if (!status && typeof req.body.completed === "boolean") status = req.body.completed ? "done" : "todo";
  if (!TASK_STATUSES.includes(status)) throw httpError(400, "Unknown task status.");

  const at = status === "todo" ? null : new Date();
  const mission = await timer.step(
    "db-update",
    DailyMission.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id, "tasks._id": req.params.taskId },
      {
        $set: {
          "tasks.$.status": status,
          "tasks.$.statusAt": at,
          "tasks.$.completed": status === "done",
          "tasks.$.completedAt": status === "done" ? at : null,
        },
      },
      { projection: { goal: 1 } },
    ).lean(),
  );
  if (!mission) throw httpError(404, "Task not found.");

  timer.done();
  res.json({ ok: true, task: { _id: req.params.taskId, status, statusAt: at } });
  syncLater(req.params.id, mission.goal);
};

const cleanTask = (task) => ({
  _id: mongoose.isValidObjectId(task._id) ? task._id : new mongoose.Types.ObjectId(),
  title: String(task.title || "").trim().slice(0, 200) || "Task",
  minutes: Math.min(480, Math.max(5, Number(task.minutes) || 30)),
  status: TASK_STATUSES.includes(task.status) ? task.status : "todo",
  completed: task.status === "done",
  statusAt: task.statusAt || null,
  completedAt: task.status === "done" ? task.completedAt || task.statusAt || new Date() : null,
  addedByUser: Boolean(task.addedByUser),
  carryCount: Number(task.carryCount) || 0,
  skipCount: Number(task.skipCount) || 0,
});

// POST /api/missions/:id/tasks  { title, minutes }  -> add your own task
export const addTask = async (req, res) => {
  const timer = startTimer(res, "add-task");
  const title = req.body.title?.trim();
  if (!title) throw httpError(400, "Task title is required.");

  const task = cleanTask({ title, minutes: req.body.minutes, addedByUser: true });
  const mission = await timer.step(
    "db-update",
    DailyMission.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      { $push: { tasks: task } },
      { projection: { goal: 1 } },
    ).lean(),
  );
  if (!mission) throw httpError(404, "Mission not found.");

  timer.done();
  res.status(201).json({ ok: true, task });
  syncLater(req.params.id, mission.goal);
};

// DELETE /api/missions/:id/tasks/:taskId
export const deleteTask = async (req, res) => {
  const timer = startTimer(res, "delete-task");
  const mission = await timer.step(
    "db-update",
    DailyMission.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id, "tasks._id": req.params.taskId },
      { $pull: { tasks: { _id: req.params.taskId } } },
      { projection: { goal: 1 } },
    ).lean(),
  );
  if (!mission) throw httpError(404, "Task not found.");

  timer.done();
  res.json({ ok: true });
  syncLater(req.params.id, mission.goal);
};

// PUT /api/missions/:id/tasks  { tasks, title? }  -> put back an earlier task list
// Used by "Undo" after removing a task or regenerating.
export const restoreTasks = async (req, res) => {
  if (!Array.isArray(req.body.tasks) || req.body.tasks.length > 20) throw httpError(400, "Send the task list.");

  const set = { tasks: req.body.tasks.map(cleanTask) };
  if (typeof req.body.title === "string" && req.body.title.trim()) set.title = req.body.title.trim().slice(0, 200);
  const mission = await DailyMission.findOneAndUpdate(
    { _id: req.params.id, user: req.user._id },
    { $set: set },
    { projection: { goal: 1 } },
  ).lean();
  if (!mission) throw httpError(404, "Mission not found.");

  res.json({ ok: true });
  syncLater(req.params.id, mission.goal);
};

// POST /api/missions/:id/regenerate  -> new tasks for this goal today
export const regenerateMission = async (req, res) => {
  const mission = await findOwned(DailyMission, req.params.id, req.user._id);
  const goal = await findOwned(Goal, mission.goal, req.user._id);

  const updated = (await regenerateGoalPlan(mission, goal)).toObject();
  res.json({ ...updated, goal: { _id: goal._id, title: goal.title } });
  syncGoalProgressLater(goal._id);
};

// PUT /api/missions/notes/:day  { note }  -> "How did today go?"
export const saveDayNote = async (req, res) => {
  if (!isDayKey(req.params.day)) throw httpError(400, "Invalid day.");
  const note = String(req.body.note || "").trim().slice(0, 280);
  await DayNote.updateOne({ user: req.user._id, day: req.params.day }, { $set: { note } }, { upsert: true });
  res.json({ ok: true, note });
};
