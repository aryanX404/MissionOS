import mongoose from "mongoose";
import Goal from "../models/Goal.js";
import User from "../models/User.js";
import Habit from "../models/Habit.js";
import Roadmap from "../models/Roadmap.js";
import DayPlan from "../models/DayPlan.js";
import { publicMidday, middayDue } from "../services/middayService.js";
import DailyMission from "../models/DailyMission.js";
import findOwned from "../utils/findOwned.js";
import { dayKeyFrom, addDays, isValidTimeZone, hourInZone, DEFAULT_TIMEZONE } from "../utils/date.js";
import { weekCards } from "../services/weekLoopService.js";
import { markFor, markWords } from "../services/availabilityService.js";
import {
  ensureDailyPlan,
  upgradeOldPlans,
  lightDay,
  PLAN_HOUR,
} from "../services/dailyPlanService.js";
import { weekStart } from "../services/habitStats.js";
import { orderMissions, publicMission, publicTask } from "../services/dayScore.js";
import WeekPlan from "../models/WeekPlan.js";
import { swapTask as swapAI } from "../ai/goalPlanning.js";
import { reviewWeekFor } from "../services/weekService.js";
import { activityStreak } from "../services/statsService.js";
import { habitStats } from "../services/habitStats.js";
import { syncGoalProgressLater, targetForPhase } from "../services/progressService.js";
import { inBackground } from "../utils/background.js";
import { startTimer } from "../utils/timing.js";
import { httpError } from "../middlewares/errorMiddleware.js";

const GOAL_FIELDS = "title description progress deadline estimatedDailyHours category tasksDone currentPhase priority reality planStatus roadmapGenerated status celebrate user startingLevel doneLooksLike planVersion";
const GOAL_PROJECTION = Object.fromEntries(GOAL_FIELDS.split(" ").map((f) => [f, 1]));

// The browser sends its time zone; remember it so the 5 AM job uses it.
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
// goals (with their phases, for instant progress), today's plan, habits and
// the streak.
// The plan is made at 05:00, or here on the first open after that (AI, or the
// offline planner); otherwise this is only a read. Before 05:00 the page keeps
// showing the day before (`waiting`), so tasks finished after midnight can
// still be ticked and count for the new plan. Never two plans per day: see
// ensureDailyPlan.
export const getTodayMissions = async (req, res) => {
  const timer = startTimer(res, "today");
  const day = dayKeyFrom(req.query.day);
  const userId = req.user._id;
  const readPlan = () => DailyMission.find({ user: userId, day }).lean();

  const [goals, saved, habits, phases, activity, dayPlanFound, plannedLastWeek] = await timer.step(
    "db-read",
    Promise.all([
      Goal.find({ user: userId, status: "active" }, GOAL_PROJECTION).sort({ createdAt: 1 }).lean(),
      readPlan(),
      Habit.find({ user: userId, archived: false }).sort({ createdAt: 1 }).lean(),
      Roadmap.find({ user: userId }, { goal: 1, phaseNumber: 1, title: 1, durationDays: 1, targetTasks: 1, status: 1 })
        .sort({ phaseNumber: 1 })
        .lean(),
      // The streak also counts archived habits' history.
      activityStreak(userId, day),
      DayPlan.findOne({ user: userId, day }, { message: 1, midday: 1, rest: 1, light: 1, makeUp: 1, morning: 1, nudge: 1 }).lean(),
      // Was anything planned in the week the review is about? (for the banner)
      DailyMission.exists({ user: userId, day: { $gte: reviewWeekFor(day).start, $lte: reviewWeekFor(day).end } }),
      rememberTimeZone(req.user, req.query.tz),
    ]),
  );

  let missions = saved;
  const planned = new Set(saved.map((m) => String(m.goal)));
  let dayPlan = dayPlanFound;

  // Only goals with a running plan get tasks (not drafts still in setup).
  const plannable = goals.filter((g) => g.roadmapGenerated);
  const hour = hourInZone(req.user.timezone || DEFAULT_TIMEZONE);
  const waiting = hour < PLAN_HOUR && plannable.length > 0 && saved.length === 0;
  if (!waiting && plannable.some((g) => !planned.has(String(g._id)))) {
    await timer.step("make-plan", ensureDailyPlan(userId, day));
    [missions, dayPlan] = await Promise.all([readPlan(), DayPlan.findOne({ user: userId, day }).lean()]);
  }
  if (waiting) missions = await DailyMission.find({ user: userId, day: addDays(day, -1) }).lean();
  // They've seen today's plan: no need to announce it any more.
  if (!waiting && hour >= PLAN_HOUR && !dayPlan?.morning?.doneAt && !dayPlan?.morning?.seenAt) {
    await DayPlan.updateOne({ user: userId, day }, { $set: { "morning.seenAt": new Date() } }, { upsert: true }).catch((error) => {
      if (error.code !== 11000) throw error; // a parallel request saved it first
    });
  }

  // This week per locked goal, and the days marked on the calendar.
  const [cards, mark] = await timer.step("weeks", Promise.all([weekCards(goals, day, hour), markFor(userId, day)]));
  if (!waiting && (await upgradeOldPlans(withGoals(missions, goals)))) missions = await readPlan();

  // Phases per goal, so the client can move progress the moment a task is ticked.
  const phasesByGoal = new Map();
  phases.forEach((p) => {
    const list = phasesByGoal.get(String(p.goal)) || [];
    list.push({ phaseNumber: p.phaseNumber, title: p.title, target: targetForPhase(p), status: p.status });
    phasesByGoal.set(String(p.goal), list);
  });
  // Settling a week can finish a milestone: read the fresh progress and moment.
  const fresh = cards.length
    ? new Map(
        (await Goal.find({ _id: { $in: cards.map((c) => c.goalId) } }, { progress: 1, celebrate: 1, currentPhase: 1 }).lean()).map((g) => [
          String(g._id),
          g,
        ]),
      )
    : new Map();
  const goalsOut = goals.map((g) => ({ ...g, ...(fresh.get(String(g._id)) || {}), phases: phasesByGoal.get(String(g._id)) || [] }));

  timer.done();
  res.json({
    day,
    waiting, // before 05:00, with no plan yet: the missions are yesterday's
    rest: Boolean(dayPlan?.rest),
    light: dayPlan?.light?.mode ? dayPlan.light : null,
    makeUp: dayPlan?.makeUp || 0,
    weekCards: cards,
    marked: mark ? { ...mark, words: markWords(mark) } : null,
    week: plannedLastWeek ? reviewWeekFor(day) : null,
    message: dayPlan?.message || "",
    middayDue: middayDue(req.user),
    midday: publicMidday(dayPlan),
    goals: goalsOut,
    // Hardest goal first; inside a goal the tasks are saved in that order.
    missions: orderMissions(withGoals(missions, goalsOut), new Map(goals.map((g) => [String(g._id), g]))).map(publicMission),
    nudge: dayPlan?.nudge?.title ? { title: dayPlan.nudge.title, body: dayPlan.nudge.body } : null,
    habits: habits.map((h) => habitStats(h, day)),
    streak: activity.streak,
    activeToday: activity.activeToday,
  });
};

// POST /api/missions/today/plan { day }  -> make today's plan now (before 05:00)
export const planToday = async (req, res) => {
  const day = dayKeyFrom(req.body.day);
  await ensureDailyPlan(req.user._id, day);
  const missions = await DailyMission.find({ user: req.user._id, day }).populate("goal", GOAL_FIELDS).lean();
  res.json({ day, missions: missions.filter((m) => m.goal).map(publicMission) });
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
  const waiting = hourInZone(req.user.timezone || DEFAULT_TIMEZONE) < PLAN_HOUR;
  if (!mission && goal.status === "active" && !waiting) {
    await ensureDailyPlan(req.user._id, day);
    mission = await readMission();
  }

  res.json(publicMission(mission));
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

  res.json(missions.map(publicMission));
};

// After the response: recalculate the mission's % and the goal's progress.
// (async, so even a synchronous throw ends up in .catch and never reaches
// the error handler after the response has gone.)
const syncLater = (missionId, goalId) => {
  inBackground(() => DailyMission.syncStats(missionId), (error) =>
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
  // Kept on undo, so a restored task still opens with its detail.
  reason: String(task.reason || "").slice(0, 240),
  steps: (Array.isArray(task.steps) ? task.steps : []).map((s) => String(s).slice(0, 160)).slice(0, 4),
  doneWhen: String(task.doneWhen || "").slice(0, 200),
  resource: String(task.resource || "").slice(0, 160),
  editedByUser: Boolean(task.editedByUser),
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
  res.status(201).json({ ok: true, task: publicTask(task) });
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
// Used by "Undo" after removing, editing or swapping a task.
export const restoreTasks = async (req, res) => {
  if (!Array.isArray(req.body.tasks) || req.body.tasks.length > 20) throw httpError(400, "Send the task list.");

  // The browser never has a task's weight, so it's kept from the saved copy.
  const saved = await DailyMission.findOne({ _id: req.params.id, user: req.user._id }, { tasks: 1 }).lean();
  const old = new Map((saved?.tasks || []).map((t) => [String(t._id), t]));
  const tasks = req.body.tasks.map((task) => {
    const clean = cleanTask(task);
    const before = old.get(String(clean._id));
    return { ...clean, weight: before?.weight ?? null, hard: before?.hard ?? null };
  });
  const set = { tasks };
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

// PATCH /api/missions/:id/tasks/:taskId/details  { title, minutes } -> edit a task
export const editTask = async (req, res) => {
  const set = {};
  if (req.body.title !== undefined) {
    const title = String(req.body.title).trim().slice(0, 200);
    if (!title) throw httpError(400, "A task needs a title.");
    set["tasks.$.title"] = title;
  }
  if (req.body.minutes !== undefined) set["tasks.$.minutes"] = Math.min(240, Math.max(5, Math.round(Number(req.body.minutes) || 30)));
  if (!Object.keys(set).length) throw httpError(400, "Nothing to change.");
  set["tasks.$.editedByUser"] = true;

  const mission = await DailyMission.findOneAndUpdate(
    { _id: req.params.id, user: req.user._id, "tasks._id": req.params.taskId },
    { $set: set },
    { new: true, projection: { tasks: 1 } },
  ).lean();
  if (!mission) throw httpError(404, "Task not found.");
  res.json({ ok: true, task: publicTask(mission.tasks.find((t) => String(t._id) === req.params.taskId)) });
};

// POST /api/missions/:id/tasks/:taskId/swap -> { task, previous }
// One task for another of the same scope and minutes (AI). The old one comes
// back with Undo (PUT /:id/tasks with the old list).
export const swapTask = async (req, res) => {
  const mission = await findOwned(DailyMission, req.params.id, req.user._id);
  const task = mission.tasks.id(req.params.taskId);
  if (!task) throw httpError(404, "Task not found.");
  const goal = await findOwned(Goal, mission.goal, req.user._id);
  const [week, phase] = await Promise.all([
    WeekPlan.findOne({ goal: goal._id, weekStart: weekStart(mission.day) }, { focus: 1, targets: 1 }).lean(),
    Roadmap.findOne({ goal: goal._id, phaseNumber: mission.phaseNumber }, { title: 1, focus: 1 }).lean(),
  ]);
  const today = mission.tasks.map((t) => t.title);
  const offline = () => {
    const item = (phase?.focus || []).find((i) => !today.some((t) => t.toLowerCase().includes(i.toLowerCase()))) || phase?.title || goal.title;
    return {
      task: {
        title: `Practise ${item}`,
        minutes: task.minutes,
        why: "A different angle on this week's work.",
        steps: [`Pick one small exercise on ${item}`, "Work through it without notes", "Check your answer and note what was hard"],
        doneWhen: "One exercise finished and checked.",
        resource: `${item} exercises`,
      },
    };
  };
  const { data } = await swapAI(
    req.user._id,
    mission.day,
    {
      goal: goal.title,
      alreadyKnow: goal.startingLevel || "",
      weekFocus: week ? { focus: week.focus, targets: week.targets } : phase ? { focus: phase.title, items: phase.focus } : null,
      task: { title: task.title, minutes: task.minutes, why: task.reason || "" },
      todayTasks: today,
    },
    offline,
  );

  const previous = task.toObject();
  const next = { ...data.task, minutes: Math.min(45, task.minutes || data.task.minutes) };
  task.set({ title: next.title, minutes: next.minutes, reason: next.why, steps: next.steps, doneWhen: next.doneWhen, resource: next.resource, editedByUser: false });
  await mission.save();
  res.json({ task: publicTask(task), previous: publicTask(previous) });
};

// POST /api/missions/today/light { day, mode: half | quarter | rest }
export const light = async (req, res) => {
  res.json(await lightDay(req.user._id, dayKeyFrom(req.body.day), req.body.mode));
};

// POST /api/missions/today/rest  { day, rest }  -> mark today as a rest day
// (at most one per week, Monday-Sunday). The streak isn't broken by it.
export const setRestDay = async (req, res) => {
  const day = dayKeyFrom(req.body.day);
  const rest = req.body.rest !== false;
  if (rest) {
    const monday = weekStart(day);
    const other = await DayPlan.findOne(
      { user: req.user._id, rest: true, day: { $gte: monday, $lte: addDays(monday, 6), $ne: day } },
      { day: 1 },
    ).lean();
    if (other) throw httpError(409, "You've had your rest day this week. One a week keeps the streak honest.");
  }
  // Undoing a rest day also undoes its "light day" (nothing to make up).
  await DayPlan.updateOne({ user: req.user._id, day }, rest ? { $set: { rest } } : { $set: { rest, light: { mode: null, dropped: 0 } } }, { upsert: true });
  res.json({ rest });
};
