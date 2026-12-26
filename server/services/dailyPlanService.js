// The daily plan: every active goal gets today's tasks once a day.
//
// - scheduler.js calls ensureDailyPlan() for every user at 05:00 their time.
// - If the server was off at 05:00, the first visit after 05:00 makes it.
// - Unfinished tasks come back by themselves (carriedFor below). They stay on
//   their own day too, so a past day still shows what was missed.
// - The time to plan for is never asked: it comes from the goals, the free
//   time in the profile, the calendar and how the last days went.
// - The unique (goal, day) index and the in-flight map below make sure a
//   goal never gets two plans for the same day.

import Goal from "../models/Goal.js";
import Roadmap from "../models/Roadmap.js";
import User from "../models/User.js";
import DailyMission, { setTaskStatus, taskStatus } from "../models/DailyMission.js";
import Habit from "../models/Habit.js";
import { dayPercent, hardestFirst, taskScore } from "./dayScore.js";
import { computeProgress } from "./progressService.js";
import { currentPhaseFor } from "./missionService.js";
import { PLANNED_GOALS } from "../models/Goal.js";
import { weekStart } from "./habitStats.js";
import { generatePlan } from "../ai/index.js";
import DayPlan from "../models/DayPlan.js";
import { addDays, daysBetween, toDayKey } from "../utils/date.js";
import { smallerVersion } from "./ai/templatePlanner.js";
import { checkRealityLater } from "./realityService.js";
import { goalsWithAcceptedWeek, prepareWeeks } from "./weekLoopService.js";
import { dailyBrief } from "./roadmapService.js";
import { isoWeekday, markFor, LITTLE_MINUTES } from "./availabilityService.js";
import { httpError } from "../middlewares/errorMiddleware.js";

export const PLAN_HOUR = 5; // 05:00 in the user's time zone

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

// ---- Today's time budget ---------------------------------------------------
// Minutes for the whole day (null = each goal's own hours/day), split across
// the goals by priority and deadline:
// High 3, Medium 2, Low 1, up to x2 as the deadline gets within 90 days, and
// x1.3 when the goal is behind. A goal never gets more than 1.5x its own
// hours/day; a share under 20 minutes goes to the other goals instead
// ("not today" for that goal).
const PRIORITY_WEIGHT = { High: 3, Medium: 2, Low: 1 };
const MIN_SHARE = 20;
const round5 = (n) => Math.round(n / 5) * 5;

const weightOf = (goal, day) => {
  const daysLeft = goal.deadline ? daysBetween(day, toDayKey(goal.deadline)) : null;
  const urgency = daysLeft == null ? 1 : 1 + Math.min(1, Math.max(0, (90 - daysLeft) / 90));
  const behind = goal.reality?.realistic === false ? 1.3 : 1;
  return (PRIORITY_WEIGHT[goal.priority] || 2) * urgency * behind;
};

// -> Map(goalId -> minutes today)
export const splitBudget = (goals, budgetMinutes, day) => {
  const own = (g) => Math.round((g.estimatedDailyHours || 2) * 60);
  if (budgetMinutes == null) return new Map(goals.map((g) => [String(g._id), own(g)]));

  let active = [...goals].sort((a, b) => weightOf(b, day) - weightOf(a, day));

  for (;;) {
    const total = active.reduce((s, g) => s + weightOf(g, day), 0);
    const shares = new Map();
    let left = budgetMinutes;
    // Capped goals first, so what they can't take goes to the others.
    let pool = [...active];
    let weightLeft = total;
    let changed = true;
    while (changed) {
      changed = false;
      for (const g of pool) {
        const cap = Math.round(own(g) * 1.5);
        if ((left * weightOf(g, day)) / weightLeft > cap) {
          shares.set(String(g._id), cap);
          left -= cap;
          weightLeft -= weightOf(g, day);
          pool = pool.filter((x) => x !== g);
          changed = true;
          break;
        }
      }
    }
    pool.forEach((g) => shares.set(String(g._id), round5((left * weightOf(g, day)) / weightLeft)));

    const smallest = active[active.length - 1];
    if (active.length > 1 && shares.get(String(smallest._id)) < MIN_SHARE) {
      active = active.slice(0, -1);
      continue;
    }
    return new Map(goals.map((g) => [String(g._id), shares.get(String(g._id)) || 0]));
  }
};

// ---- How the last days went --------------------------------------------------

// Yesterday's and the recent weighted percentages, and what they mean for
// today: a run of finished days gets a bit more, a run of missed ones a day
// that's easy to win.
const PACE = { easeIn: 0.75, steady: 1, push: 1.15 };

const trackRecord = async (userId, day, goals) => {
  const goalsById = new Map(goals.map((g) => [String(g._id), g]));
  const [missions, restDays] = await Promise.all([
    DailyMission.find({ user: userId, day: { $gte: addDays(day, -7), $lt: day } }, { goal: 1, day: 1, tasks: 1 }).lean(),
    DayPlan.distinct("day", { user: userId, rest: true, day: { $gte: addDays(day, -7), $lt: day } }),
  ]);
  const days = [...new Set(missions.map((m) => m.day))]
    .sort()
    .filter((d) => !restDays.includes(d))
    .map((d) => ({ day: d, percent: dayPercent(missions.filter((m) => m.day === d), goalsById) }))
    .filter((d) => d.percent != null);
  const last3 = days.slice(-3).map((d) => d.percent);
  const average = last3.length ? Math.round(last3.reduce((a, b) => a + b, 0) / last3.length) : null;
  let pace = "steady";
  if (last3.length >= 2 && average < 35) pace = "easeIn";
  if (last3.length === 3 && average >= 90) pace = "push";
  return { days, average, pace };
};

// The day's minutes when the calendar says nothing about today: the goals' own
// hours, within the free time from the profile (null = the goals' own hours).
const usualMinutes = (goals, profile, day) => {
  const wanted = goals.reduce((s, g) => s + Math.round((g.estimatedDailyHours || 2) * 60), 0);
  const free = isoWeekday(day) >= 6 ? profile?.weekendMinutes : profile?.weekdayMinutes;
  // 180 is the "3h+" answer, so it isn't a limit.
  return free && free < 180 && free < wanted ? free : null;
};

// ---- Unfinished tasks ----------------------------------------------------------

const STUCK_AFTER = 2; // days skipped or missed before a task is made smaller

// What's still open from the goal's last planned day, ready for today:
//   tasks: back on the list; later: no room today, so they go on to tomorrow.
// The most important ones come first when they don't all fit.
const carriedFor = (last, goal, minutes, { restDay = false, shortDay = false } = {}) => {
  const unfinished = (last?.tasks || []).filter((t) => taskStatus(t) !== "done");
  const titles = new Set(unfinished.map((t) => t.title));
  const open = unfinished
    // A lighter day's "First step only: X" isn't needed when X itself is back.
    .filter((t) => !titles.has(t.title.replace(/^First step only: /, "")) || !t.title.startsWith("First step only: "))
    .map((t, i) => {
      // Being moved, or left on a rest day, isn't the task's fault.
      const missed = taskStatus(t) === "skipped" || (taskStatus(t) === "todo" && !restDay);
      const skipCount = (t.skipCount || 0) + (missed ? 1 : 0);
      return {
        id: `c${i + 1}`,
        title: t.title,
        minutes: t.minutes || 30,
        why: t.reason || "",
        steps: t.steps || [],
        doneWhen: t.doneWhen || "",
        resource: t.resource || "",
        weight: t.weight,
        hard: t.hard,
        addedByUser: Boolean(t.addedByUser),
        editedByUser: Boolean(t.editedByUser),
        carryCount: (t.carryCount || 0) + 1,
        skipCount,
        stuck: skipCount >= STUCK_AFTER && !t.addedByUser,
      };
    });

  const tasks = open.filter((t) => t.addedByUser); // their own tasks always come along
  const later = [];
  let left = minutes;
  open
    .filter((t) => !t.addedByUser)
    .sort((a, b) => taskScore(b, goal) - taskScore(a, goal))
    .forEach((t, i) => {
      // A long task mustn't be put off for ever: the first always gets its turn,
      // except on a day the user marked as short.
      if (t.minutes <= left || (i === 0 && !shortDay && minutes > 0)) {
        tasks.push(t);
        left -= t.minutes;
      } else {
        later.push(t);
      }
    });
  return { tasks, later, minutesForNew: Math.max(0, left) };
};

// Everything the planner needs to know about one goal today.
const contextFor = async (goal, day, minutesToday, { restDays = [], shortDay = false } = {}) => {
  const phase = await currentPhaseFor(goal, day);
  const [phases, last, history, brief] = await Promise.all([
    Roadmap.find({ goal: goal._id }, { phaseNumber: 1, durationDays: 1, targetTasks: 1 }).sort({ phaseNumber: 1 }).lean(),
    // The last planned day, not just yesterday: a day off in between loses nothing.
    DailyMission.findOne({ goal: goal._id, day: { $gte: addDays(day, -7), $lt: day } })
      .sort({ day: -1 })
      .lean(),
    historyFor(goal._id, day),
    dailyBrief(goal, day),
  ]);
  // The topic moves on with work done in the phase (about one topic per day's tasks).
  const { phaseDone } = computeProgress(phases, goal.tasksDone || 0);
  const carried = carriedFor(last, goal, minutesToday, { restDay: restDays.includes(last?.day), shortDay });

  return {
    goal,
    phase,
    brief,
    minutesToday,
    minutesForNew: carried.minutesForNew,
    carried: carried.tasks,
    later: carried.later,
    phaseCount: phases.length,
    dayInPhase: Math.floor(phaseDone / 3),
    daysLeft: goal.deadline ? daysBetween(day, toDayKey(goal.deadline)) : null,
    history,
  };
};

// Habits from the last 7 days, for the AI. Habits are the user's own: the AI
// only reads them, it never creates them.
const habitsFor = async (userId, day) => {
  const week = Array.from({ length: 7 }, (_, i) => addDays(day, i - 7));
  const habits = await Habit.find({ user: userId, archived: false }, { name: 1, targetPerWeek: 1, completions: 1 }).lean();
  return habits.map((h) => ({
    name: h.name,
    timesPerWeek: h.targetPerWeek,
    done: week.map((d) => (h.completions.includes(d) ? "1" : "0")).join(""), // oldest first
  }));
};

// Notification titles from the last days, so the next one is different.
export const recentLines = async (userId, day) => {
  const plans = await DayPlan.find({ user: userId, day: { $gte: addDays(day, -10), $lt: day } }, { "morning.line": 1, "nudge.line": 1 }).lean();
  return plans.flatMap((p) => [p.morning?.line, p.nudge?.line]).filter(Boolean);
};

const toMissionTasks = (tasks) =>
  tasks.map((t) => ({
    title: t.title,
    minutes: t.minutes,
    reason: t.why || "",
    steps: t.steps || [],
    doneWhen: t.doneWhen || "",
    resource: t.resource || "",
    weight: t.weight ?? null,
    hard: t.hard ?? null,
    addedByUser: Boolean(t.addedByUser),
    editedByUser: Boolean(t.editedByUser),
    carryCount: t.carryCount || 0,
    skipCount: t.skipCount || 0,
  }));

// Tasks with no room today: on today's list as "moved", which is where
// tomorrow's plan finds them.
const movedOn = (tasks) => toMissionTasks(tasks).map((t) => ({ ...t, status: "moved", statusAt: new Date() }));

const missionFields = (plan, ctx) => ({
  title: plan.title,
  phaseNumber: ctx.phase?.phaseNumber || 1,
  tasks: [...hardestFirst(toMissionTasks(plan.tasks)), ...movedOn(ctx.later)],
  estimatedTime: Math.round((plan.tasks.reduce((s, t) => s + t.minutes, 0) / 60) * 10) / 10,
  source: plan.source,
  aiGenerated: plan.source !== "offline",
});

// The compact JSON the AI gets. Small on purpose: free-tier tokens.
const planInput = (contexts, { day, habits, record, recent }) => ({
  today: day,
  lastDays: record.days, // [{ day, percent }], by importance
  averageOfLast3Days: record.average,
  pace: record.pace,
  recentNotificationTitles: recent,
  goals: contexts.map((ctx) => {
    const tasks = ctx.history.flatMap((h) => h.tasks);
    return {
      goalId: String(ctx.goal._id),
      title: ctx.goal.title,
      priority: ctx.goal.priority || "Medium",
      success: ctx.goal.description || "",
      deadline: ctx.goal.deadline ? toDayKey(ctx.goal.deadline) : null,
      daysLeft: ctx.daysLeft,
      alreadyKnow: ctx.goal.startingLevel || "",
      doneLooksLike: ctx.goal.doneLooksLike || "",
      // SMART goal, this month's milestone and this week's targets.
      ...(ctx.brief || {}),
      phase: ctx.phase
        ? {
            number: ctx.phase.phaseNumber,
            of: ctx.phaseCount,
            title: ctx.phase.title,
            items: ctx.phase.focus || [],
            itemsDone: [...new Set([...(ctx.phase.itemsDone || []), ...(ctx.phase.itemsKnown || [])])],
          }
        : null,
      journeySummary: ctx.goal.journeySummary || "",
      minutesForNew: ctx.minutesForNew,
      backToday: ctx.carried.map((t) => ({ id: t.id, title: t.title, minutes: t.minutes, daysMissed: t.skipCount, stuck: t.stuck })),
      lastPlannedDay: ctx.history[ctx.history.length - 1] || null,
      last7Days: {
        done: tasks.filter((t) => t.status === "done").length,
        skipped: tasks.filter((t) => t.status === "skipped").length,
        missed: tasks.filter((t) => t.status === "missed").length,
        recentDone: tasks.filter((t) => t.status === "done").map((t) => t.title).slice(-8),
      },
    };
  }),
  habitsLast7Days: habits,
});

// Save what the AI learned: each goal's journey summary and the phase items
// it now counts as covered.
const saveLearning = (plan, contexts) =>
  Promise.all(
    plan.goals.flatMap((g) => {
      const ctx = contexts.find((c) => String(c.goal._id) === g.goalId);
      const ops = [];
      if (g.journeySummary) ops.push(Goal.updateOne({ _id: g.goalId }, { $set: { journeySummary: g.journeySummary } }));
      // A topic counts as covered only once some of the goal's tasks are done
      // (the AI sometimes marks topics on the very first plan).
      const anyDone = ctx?.history?.some((h) => h.tasks.some((t) => t.status === "done"));
      if (g.phaseItemsDone?.length && ctx?.phase && anyDone) {
        ops.push(Roadmap.updateOne({ _id: ctx.phase._id }, { $addToSet: { itemsDone: { $each: g.phaseItemsDone } } }));
      }
      return ops;
    }),
  );

// Plan some goals (AI or offline), and save the day's message and the AI's
// notification for the morning job.
const planGoals = async (userId, day, contexts, record) => {
  const [habits, recent] = await Promise.all([habitsFor(userId, day), recentLines(userId, day)]);
  const plan = await generatePlan({ userId, day, input: planInput(contexts, { day, habits, record, recent }), contexts });
  await Promise.all([
    saveLearning(plan, contexts),
    DayPlan.updateOne(
      { user: userId, day },
      { $set: { message: plan.message, source: plan.source, ...(plan.notification ? { "morning.draft": plan.notification } : {}) } },
      { upsert: true },
    ).catch((error) => {
      if (error.code !== 11000) throw error; // a parallel request saved it first
    }),
  ]);
  return plan;
};

const inFlight = new Map();

// Minutes to add today for light days earlier this week: what's still owed,
// spread over the days left (Sunday included), at most 30 a day.
const MAX_MAKE_UP = 30;
const makeUpFor = async (userId, day) => {
  const monday = weekStart(day);
  if (monday === day) return 0;
  const earlier = await DayPlan.find({ user: userId, day: { $gte: monday, $lt: day } }, { light: 1, makeUp: 1 }).lean();
  const owed = earlier.reduce((sum, d) => sum + (d.light?.dropped || 0) - (d.makeUp || 0), 0);
  if (owed <= 0) return 0;
  const daysLeft = daysBetween(day, addDays(monday, 6)) + 1;
  return Math.min(MAX_MAKE_UP, round5(owed / daysLeft));
};

// Make today's plan for every active goal that doesn't have one yet.
// Safe to call many times: goals that already have a mission are skipped.
export const ensureDailyPlan = (userId, day) => {
  const key = `${userId}:${day}`;
  if (inFlight.has(key)) return inFlight.get(key);

  const job = (async () => {
    // A day marked "No time" on the availability calendar gets no tasks.
    const mark = await markFor(userId, day);
    if (mark?.amount === "none") return 0;
    const [allGoals, existing, dayPlan, user] = await Promise.all([
      Goal.find({ user: userId, ...PLANNED_GOALS }),
      DailyMission.find({ user: userId, day }, { goal: 1 }),
      DayPlan.findOne({ user: userId, day }, { makeUp: 1 }).lean(),
      User.findById(userId, { profile: 1 }).lean(),
    ]);
    // Nothing to do on most calls: every goal already has its day.
    const hasDay = new Set(existing.map((m) => String(m.goal)));
    if (allGoals.every((g) => hasDay.has(String(g._id)))) return 0;
    await prepareWeeks(allGoals, day);
    // Locked plans get tasks only once this week is accepted.
    const accepted = await goalsWithAcceptedWeek(allGoals, day);
    const goals = allGoals.filter((g) => g.planStatus !== "locked" || accepted.has(String(g._id)));
    const missing = goals.filter((g) => !hasDay.has(String(g._id)));
    if (missing.length === 0) return 0;

    const record = await trackRecord(userId, day, allGoals);
    let chosen = usualMinutes(goals, user?.profile, day);
    // Marked days: "A little" is about 20 minutes in all, "Half" half the usual.
    if (mark?.amount === "little") chosen = LITTLE_MINUTES;
    if (mark?.amount === "half") {
      const usual = chosen ?? goals.reduce((s, g) => s + Math.round((g.estimatedDailyHours || 2) * 60), 0);
      chosen = Math.max(15, round5(usual / 2));
    }
    const budget = splitBudget(goals, chosen, day);
    if (!mark) budget.forEach((minutes, id) => budget.set(id, minutes && Math.max(15, round5(minutes * PACE[record.pace]))));

    // Make up for light days earlier this week (the user saw "+N min/day"
    // when choosing the light day). Only the first plan of the day.
    const makeUp = !mark && !existing.length && !dayPlan?.makeUp ? await makeUpFor(userId, day) : 0;
    if (makeUp) {
      const own = goals.reduce((sum, g) => sum + (budget.get(String(g._id)) || 0), 0) || 1;
      goals.forEach((g) => {
        const id = String(g._id);
        if (budget.get(id)) budget.set(id, budget.get(id) + round5((makeUp * budget.get(id)) / own));
      });
      await DayPlan.updateOne({ user: userId, day }, { $set: { makeUp } }, { upsert: true });
    }

    const restDays = await DayPlan.distinct("day", { user: userId, rest: true, day: { $gte: addDays(day, -7), $lt: day } });
    const all = await Promise.all(
      missing.map((goal) => contextFor(goal, day, budget.get(String(goal._id)) || 0, { restDays, shortDay: Boolean(mark) })),
    );
    const contexts = all.filter((ctx) => ctx.minutesToday > 0);
    const notToday = all.filter((ctx) => !ctx.minutesToday);

    const plans = contexts.length ? (await planGoals(userId, day, contexts, record)).goals : [];
    const created = [];

    // Goals that got no time today: saved without new tasks, so they aren't
    // planned again. What was open moves on to tomorrow.
    for (const ctx of notToday) {
      try {
        created.push(
          await DailyMission.create({
            user: userId,
            goal: ctx.goal._id,
            day,
            title: "Not today",
            tasks: [...toMissionTasks(ctx.carried), ...movedOn(ctx.later)],
            estimatedTime: 0,
            source: "budget",
          }),
        );
      } catch (error) {
        if (error.code !== 11000) throw error;
      }
    }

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

    goals.forEach((goal) => checkRealityLater(goal, day));

    return created.length;
  })().finally(() => inFlight.delete(key));

  inFlight.set(key, job);
  return job;
};

// Replaces an old generic plan (from before the AI planner) once, on its own.
// Tasks the user added themselves stay.
const replaceOldPlan = async (mission, goal) => {
  const { user: userId, day } = mission;
  const [goals, user] = await Promise.all([Goal.find({ user: userId, ...PLANNED_GOALS }).lean(), User.findById(userId, { profile: 1 }).lean()]);
  // Same share of the day's time as in the morning (at least 20 minutes).
  const minutes = Math.max(MIN_SHARE, splitBudget(goals, usualMinutes(goals, user?.profile, day), day).get(String(goal._id)) || 0);
  const ctx = await contextFor(goal, day, minutes);
  const result = await planGoals(userId, day, [ctx], await trackRecord(userId, day, goals));
  const ownTasks = mission.tasks.filter((t) => t.addedByUser);
  const fields = missionFields(result.goals[0], ctx);

  mission.set({ ...fields, tasks: [...fields.tasks, ...ownTasks] });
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
      if (mission && goal && isOldGenericPlan(mission)) await replaceOldPlan(mission, goal);
    }),
  );
  return old.length;
};

// ---- Lighter days --------------------------------------------------------------

const isOpen = (t) => taskStatus(t) === "todo" && !t.addedByUser;

// Keep today's most important open tasks within `total` minutes and move the
// rest to tomorrow. When not even one fits, today gets just its first step.
// Done, skipped and your own tasks stay as they are.
const keepWithin = async (userId, day, total) => {
  const missions = await DailyMission.find({ user: userId, day });
  const goals = await Goal.find({ _id: { $in: missions.map((m) => m.goal) } }, { priority: 1 }).lean();
  const goalOf = (m) => goals.find((g) => String(g._id) === String(m.goal));
  const open = missions
    .flatMap((mission) => mission.tasks.filter(isOpen).map((task) => ({ mission, task })))
    .sort((a, b) => taskScore(b.task, goalOf(b.mission)) - taskScore(a.task, goalOf(a.mission)));
  if (!open.length) return;

  let left = total;
  const moved = open.filter(({ task }) => {
    if (task.minutes > left) return true;
    left -= task.minutes;
    return false;
  });
  if (moved.length === open.length) {
    const { mission, task } = open[0];
    const [first] = toMissionTasks([{ ...task.toObject(), ...smallerVersion(task), why: "One small step keeps it moving.", steps: task.steps.slice(0, 1) }]);
    mission.tasks.push({ ...first, minutes: total, doneWhen: "" });
  }
  moved.forEach(({ task }) => setTaskStatus(task, "moved"));

  await Promise.all(
    [...new Set(open.map((o) => o.mission))].map((m) => {
      m.syncStatus();
      return m.save();
    }),
  );
};

// Fit today's open tasks into `total` minutes (a day marked "A little" or
// "Half" after it was planned).
export const fitToday = async (userId, day, total) => {
  const missions = await DailyMission.find({ user: userId, day }, { tasks: 1 }).lean();
  if (openMinutes(missions) > total + 5) await keepWithin(userId, day, total);
};

// Open planned minutes today (the user's own tasks don't count).
export const openMinutes = (missions) =>
  missions.reduce((sum, m) => sum + m.tasks.filter(isOpen).reduce((s, t) => s + t.minutes, 0), 0);

// "Light day": half | quarter (just 15 minutes) | rest. The dropped minutes
// are made up over the rest of the week (the user saw "+N min/day" first).
export const lightDay = async (userId, day, mode) => {
  if (!["half", "quarter", "rest"].includes(mode)) throw httpError(400, "Choose half, quarter or rest.");
  const [missions, dayPlan] = await Promise.all([
    DailyMission.find({ user: userId, day }, { tasks: 1 }).lean(),
    DayPlan.findOne({ user: userId, day }, { light: 1 }).lean(),
  ]);
  if (dayPlan?.light?.mode) throw httpError(409, "Today is already a light day.");
  const before = openMinutes(missions);

  if (mode === "rest") {
    const monday = weekStart(day);
    const other = await DayPlan.exists({ user: userId, rest: true, day: { $gte: monday, $lte: addDays(monday, 6), $ne: day } });
    if (other) throw httpError(409, "You've had your rest day this week. One a week keeps the streak honest.");
    await DayPlan.updateOne({ user: userId, day }, { $set: { rest: true, light: { mode, dropped: before } } }, { upsert: true });
    return { mode, dropped: before };
  }

  if (before > (mode === "quarter" ? 15 : 10)) await keepWithin(userId, day, mode === "quarter" ? 15 : Math.max(10, round5(before / 2)));
  const after = openMinutes(await DailyMission.find({ user: userId, day }, { tasks: 1 }).lean());
  const dropped = Math.max(0, before - after);
  await DayPlan.updateOne({ user: userId, day }, { $set: { light: { mode, dropped } } }, { upsert: true });
  return { mode, dropped };
};
