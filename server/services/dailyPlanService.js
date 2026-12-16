// The daily plan: every active goal gets today's tasks once a day.
//
// - scheduler.js calls ensureDailyPlan() for every user after 06:00 their time.
// - If the server was off at 06:00, the first visit after 06:00 makes it.
// - The unique (goal, day) index and the in-flight map below make sure a
//   goal never gets two plans for the same day.

import Goal from "../models/Goal.js";
import Roadmap from "../models/Roadmap.js";
import DailyMission, { taskStatus } from "../models/DailyMission.js";
import Habit from "../models/Habit.js";
import DayNote from "../models/DayNote.js";
import { computeProgress } from "./progressService.js";
import { buildRoadmap, currentPhaseFor } from "./missionService.js";
import { generatePlan } from "../ai/index.js";
import DayPlan from "../models/DayPlan.js";
import { addDays, daysBetween, toDayKey } from "../utils/date.js";

export const PLAN_HOUR = 6; // 06:00 in the user's time zone

// Hook for later (e.g. a 6 AM browser notification). Each listener gets
// { userId, day, missions } after a plan is created. Nothing uses it yet.
const planListeners = new Set();
export const onPlanCreated = (listener) => {
  planListeners.add(listener);
  return () => planListeners.delete(listener);
};

// Last 7 days of one goal's tasks, oldest first, for the AI.
const historyFor = async (goalId, day) => {
  const missions = await DailyMission.find({
    goal: goalId,
    day: { $gte: addDays(day, -7), $lt: day },
  }).sort({ day: 1 });

  return missions.map((m) => ({
    day: m.day,
    tasks: m.tasks.map((t) => {
      const status = taskStatus(t);
      // done | skipped | moved (to the next day on purpose) | missed (never touched)
      return { title: t.title, minutes: t.minutes, status: status === "todo" ? "missed" : status };
    }),
  }));
};

// Everything the planner needs to know about one goal today.
const contextFor = async (goal, day) => {
  if (!goal.roadmapGenerated) await buildRoadmap(goal, day);

  const phase = await currentPhaseFor(goal, day);
  const [phases, yesterdayMission, history] = await Promise.all([
    Roadmap.find({ goal: goal._id }, { phaseNumber: 1, durationDays: 1, targetTasks: 1 }).sort({ phaseNumber: 1 }).lean(),
    DailyMission.findOne({ goal: goal._id, day: addDays(day, -1) }).lean(),
    historyFor(goal._id, day),
  ]);
  // The topic moves on with work done in the phase (about one topic per day's tasks).
  const { phaseDone } = computeProgress(phases, goal.tasksDone || 0);

  return {
    goal,
    phase,
    phaseCount: phases.length,
    dayInPhase: Math.floor(phaseDone / 3),
    daysLeft: goal.deadline ? daysBetween(day, toDayKey(goal.deadline)) : null,
    history,
    yesterday: (yesterdayMission?.tasks || []).map((t) => ({
      title: t.title,
      minutes: t.minutes,
      status: taskStatus(t),
      carryCount: t.carryCount,
      skipCount: t.skipCount,
    })),
  };
};

// Habits and the user's end-of-day notes from the last 7 days, for the AI.
// Habits are the user's own: the AI only reads them (e.g. to lighten a day
// when the workout keeps being missed), it never creates them.
const userContextFor = async (userId, day) => {
  const week = Array.from({ length: 7 }, (_, i) => addDays(day, i - 7));
  const [habits, notes] = await Promise.all([
    Habit.find({ user: userId, archived: false }, { name: 1, targetPerWeek: 1, completions: 1 }).lean(),
    DayNote.find({ user: userId, day: { $gte: week[0], $lt: day } }, { day: 1, note: 1, _id: 0 }).sort({ day: 1 }).lean(),
  ]);
  return {
    habits: habits.map((h) => ({
      name: h.name,
      timesPerWeek: h.targetPerWeek,
      last7Days: week.map((d) => ({ day: d, done: h.completions.includes(d) })),
    })),
    notes: notes.filter((n) => n.note),
  };
};

const toMissionTasks = (tasks) =>
  tasks.map((t) => ({
    title: t.title,
    minutes: t.minutes,
    reason: t.why || "",
    carryCount: t.carryCount || 0,
    skipCount: t.skipCount || 0,
  }));

const missionFields = (plan, ctx) => ({
  title: plan.title,
  phaseNumber: ctx.phase?.phaseNumber || 1,
  tasks: toMissionTasks(plan.tasks),
  estimatedTime: Math.round((plan.tasks.reduce((s, t) => s + t.minutes, 0) / 60) * 10) / 10,
  source: plan.source,
  aiGenerated: plan.source !== "offline",
});

// The compact JSON the AI gets. Small on purpose: free-tier tokens.
const planInput = (contexts, userContext, day) => {
  const yesterday = addDays(day, -1);
  return {
    today: day,
    goals: contexts.map((ctx) => {
      const tasks = ctx.history.flatMap((h) => h.tasks);
      return {
        goalId: String(ctx.goal._id),
        title: ctx.goal.title,
        success: ctx.goal.description || "",
        deadline: ctx.goal.deadline ? toDayKey(ctx.goal.deadline) : null,
        daysLeft: ctx.daysLeft,
        hoursPerDay: ctx.goal.estimatedDailyHours || 2,
        phase: ctx.phase
          ? {
              number: ctx.phase.phaseNumber,
              of: ctx.phaseCount,
              title: ctx.phase.title,
              items: ctx.phase.focus || [],
              itemsDone: ctx.phase.itemsDone || [],
            }
          : null,
        journeySummary: ctx.goal.journeySummary || "",
        yesterday: ctx.yesterday.map((t) => ({ title: t.title, minutes: t.minutes, status: t.status })),
        last7Days: {
          done: tasks.filter((t) => t.status === "done").length,
          skipped: tasks.filter((t) => t.status === "skipped").length,
          missed: tasks.filter((t) => t.status === "missed").length,
          recentDone: tasks.filter((t) => t.status === "done").map((t) => t.title).slice(-8),
        },
      };
    }),
    habitsLast7Days: userContext.habits.map((h) => ({
      name: h.name,
      timesPerWeek: h.timesPerWeek,
      done: h.last7Days.map((d) => (d.done ? "1" : "0")).join(""), // oldest first
    })),
    endOfDayNote: userContext.notes.find((n) => n.day === yesterday)?.note || "",
  };
};

// Save what the AI learned: each goal's journey summary and the phase items
// it now counts as covered.
const saveLearning = (plan, contexts) =>
  Promise.all(
    plan.goals.flatMap((g) => {
      const ctx = contexts.find((c) => String(c.goal._id) === g.goalId);
      const ops = [];
      if (g.journeySummary) ops.push(Goal.updateOne({ _id: g.goalId }, { $set: { journeySummary: g.journeySummary } }));
      if (g.phaseItemsDone?.length && ctx?.phase) {
        ops.push(Roadmap.updateOne({ _id: ctx.phase._id }, { $addToSet: { itemsDone: { $each: g.phaseItemsDone } } }));
      }
      return ops;
    }),
  );

// Plan some goals (AI or offline), then save the day's message once.
const planGoals = async (userId, day, contexts) => {
  const userContext = await userContextFor(userId, day);
  const plan = await generatePlan({ userId, day, input: planInput(contexts, userContext, day), contexts });
  await Promise.all([
    saveLearning(plan, contexts),
    DayPlan.updateOne(
      { user: userId, day },
      { $setOnInsert: { message: plan.message, source: plan.source } },
      { upsert: true },
    ).catch((error) => {
      if (error.code !== 11000) throw error; // a parallel request saved it first
    }),
  ]);
  return plan;
};

const inFlight = new Map();

// Make today's plan for every active goal that doesn't have one yet.
// Safe to call many times: goals that already have a mission are skipped.
export const ensureDailyPlan = (userId, day) => {
  const key = `${userId}:${day}`;
  if (inFlight.has(key)) return inFlight.get(key);

  const job = (async () => {
    const [goals, existing] = await Promise.all([
      Goal.find({ user: userId, status: "active" }),
      DailyMission.find({ user: userId, day }, { goal: 1 }),
    ]);
    const planned = new Set(existing.map((m) => String(m.goal)));
    const missing = goals.filter((g) => !planned.has(String(g._id)));
    if (missing.length === 0) return 0;

    const contexts = [];
    for (const goal of missing) contexts.push(await contextFor(goal, day));

    const { goals: plans } = await planGoals(userId, day, contexts);
    const created = [];

    for (const plan of plans) {
      const ctx = contexts.find((c) => String(c.goal._id) === plan.goalId);
      try {
        created.push(
          await DailyMission.create({ user: userId, goal: ctx.goal._id, day, ...missionFields(plan, ctx) }),
        );
      } catch (error) {
        // Another request made this goal's plan a moment ago: keep that one.
        if (error.code !== 11000) throw error;
      }
    }

    if (created.length) {
      planListeners.forEach((listener) => {
        try {
          listener({ userId, day, missions: created });
        } catch (error) {
          console.warn(`Plan listener failed: ${error.message}`);
        }
      });
    }

    return created.length;
  })().finally(() => inFlight.delete(key));

  inFlight.set(key, job);
  return job;
};

// Manual "Regenerate" for one goal. Tasks the user added themselves stay.
export const regenerateGoalPlan = async (mission, goal) => {
  const ctx = await contextFor(goal, mission.day);
  const userContext = await userContextFor(mission.user, mission.day);
  const result = await generatePlan({
    userId: mission.user,
    day: mission.day,
    input: planInput([ctx], userContext, mission.day),
    contexts: [ctx],
  });
  await saveLearning(result, [ctx]);
  const [plan] = result.goals;
  const ownTasks = mission.tasks.filter((t) => t.addedByUser);

  mission.set({ ...missionFields(plan, ctx), tasks: [...toMissionTasks(plan.tasks), ...ownTasks] });
  mission.syncStatus();
  return mission.save();
};

// Plans made by the old generic templates ("Build: Requirements", "Commit,
// push and write a short dev log") are recognised by their per-task `reason`
// text, which the new planner no longer writes. If none of their tasks has been
// touched yet, they are replaced with goal-specific ones once.
export const isOldGenericPlan = (mission) =>
  mission.source === "template" &&
  mission.tasks.some((t) => t.reason && !t.addedByUser && t.reason !== "Added by you") &&
  mission.tasks.every((t) => !t.completed && (t.status || "todo") === "todo");

export const upgradeOldPlans = async (missions) => {
  const old = missions.filter(isOldGenericPlan);
  await Promise.all(
    old.map(async (m) => {
      const [mission, goal] = await Promise.all([DailyMission.findById(m._id), Goal.findById(m.goal?._id || m.goal)]);
      if (mission && goal && isOldGenericPlan(mission)) await regenerateGoalPlan(mission, goal);
    }),
  );
  return old.length;
};
