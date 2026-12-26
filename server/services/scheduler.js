// The timed jobs of the daily plan: the 05:00 plan and its notification, and
// one evening check for skipped days.
//
// Both run every minute, from node-cron here or from routes/cronRoutes.js on
// Vercel, and look for users whose local time is inside a window. What's done
// is saved in DayPlan, so a missed minute is caught up on the next one and a
// second run does nothing. ensureDailyPlan never makes a second plan for a day.

import cron from "node-cron";
import DailyMission, { taskStatus } from "../models/DailyMission.js";
import DayPlan from "../models/DayPlan.js";
import Goal, { PLANNED_GOALS } from "../models/Goal.js";
import PushSubscription from "../models/PushSubscription.js";
import User from "../models/User.js";
import { nudgeText } from "../ai/index.js";
import { addDays, dayKeyInZone, daysBetween, hourInZone, toDayKey } from "../utils/date.js";
import { markFor } from "./availabilityService.js";
import { ensureDailyPlan, PLAN_HOUR, recentLines } from "./dailyPlanService.js";
import { dayPercent, orderMissions } from "./dayScore.js";
import { refreshStaleRoadmaps } from "./missionService.js";
import { markOldGoalsForReview } from "./planService.js";
import { backfillGoalProgress } from "./progressService.js";
import { sendPush } from "./pushService.js";
import { compose, MORNING_LINES, NUDGE_LINES } from "./voice.js";

// From and until (exclusive) which hour a job may still run when it's late.
const MORNING = [PLAN_HOUR, 11];
const EVENING = [19, 21];
const RETRY_AFTER_MS = 10 * 60 * 1000; // a run that died is tried again

// Take a user's job for the day. False when it's done, or another run has it.
const claim = async (userId, day, job, now) => {
  try {
    const result = await DayPlan.updateOne(
      {
        user: userId,
        day,
        [`${job}.doneAt`]: null,
        $or: [{ [`${job}.claimedAt`]: null }, { [`${job}.claimedAt`]: { $lt: new Date(now - RETRY_AFTER_MS) } }],
      },
      { $set: { [`${job}.claimedAt`]: now } },
      { upsert: true },
    );
    return Boolean(result.modifiedCount || result.upsertedCount);
  } catch (error) {
    if (error.code === 11000) return false; // the day exists and didn't match
    throw error;
  }
};

const finish = (userId, day, job, fields = {}) =>
  DayPlan.updateOne(
    { user: userId, day },
    { $set: { [`${job}.doneAt`]: new Date(), ...Object.fromEntries(Object.entries(fields).map(([k, v]) => [`${job}.${k}`, v])) } },
  );

// Run `work(user, day)` once a day for each of these users inside the window.
const forEachDue = async (userIds, job, [from, until], now, work) => {
  const users = await User.find({ _id: { $in: userIds } }, { name: 1, timezone: 1, profile: 1, notifications: 1 }).lean();
  const due = users.filter((u) => {
    const hour = hourInZone(u.timezone, now);
    return hour >= from && hour < until;
  });
  const results = await Promise.all(
    due.map(async (user) => {
      const day = dayKeyInZone(user.timezone, now);
      try {
        if (!(await claim(user._id, day, job, now))) return 0;
        return await work(user, day);
      } catch (error) {
        console.error(`${job} job failed for user ${user._id}: ${error.message}`);
        return 0;
      }
    }),
  );
  return results.reduce((a, b) => a + b, 0);
};

const SIX_HOURS = 6 * 3600;

// ---- 05:00: plan the day, then say so ------------------------------------------

const planAndNotify = async (user, day) => {
  const made = await ensureDailyPlan(user._id, day);
  const [missions, goals, plan] = await Promise.all([
    DailyMission.find({ user: user._id, day }).lean(),
    Goal.find({ user: user._id, ...PLANNED_GOALS }, { priority: 1 }).lean(),
    DayPlan.findOne({ user: user._id, day }).lean(),
  ]);
  const ordered = orderMissions(missions, new Map(goals.map((g) => [String(g._id), g])));
  const open = ordered.flatMap((m) => m.tasks).filter((t) => taskStatus(t) === "todo");

  // Nothing to announce: no tasks, notifications off, or they've already looked.
  if (!open.length || user.notifications?.plan === false || plan?.morning?.seenAt) {
    await finish(user._id, day, "morning");
    return made;
  }
  const text = compose(plan?.morning?.draft, MORNING_LINES, {
    user,
    recent: await recentLines(user._id, day),
    count: `${open.length} task${open.length === 1 ? "" : "s"}`,
    first: open[0].title,
  });
  // Saved first: a crash after sending mustn't send it twice.
  await finish(user._id, day, "morning", text);
  await sendPush(user._id, { title: text.title, body: text.body, tag: `plan-${day}`, url: "/dashboard" }, { ttl: SIX_HOURS });
  return made;
};

export const runMorningPlans = async (now = new Date()) => {
  const userIds = await Goal.distinct("user", PLANNED_GOALS);
  const made = await forEachDue(userIds, "morning", MORNING, now, planAndNotify);
  if (made) console.log(`Daily plan: created ${made} goal plan(s).`);
  return made;
};

// ---- Evening: too much skipped? --------------------------------------------------

const nudgeIfSkipping = async (user, day) => {
  const from = addDays(day, -3);
  const [missions, goals, plans, mark] = await Promise.all([
    DailyMission.find({ user: user._id, day: { $gte: from, $lte: day } }).lean(),
    Goal.find({ user: user._id, ...PLANNED_GOALS }, { title: 1, priority: 1, deadline: 1 }).lean(),
    DayPlan.find({ user: user._id, day: { $gte: from, $lte: day } }, { day: 1, rest: 1, light: 1, nudge: 1 }).lean(),
    markFor(user._id, day),
  ]);
  const goalsById = new Map(goals.map((g) => [String(g._id), g]));
  const active = missions.filter((m) => goalsById.has(String(m.goal)));
  const percentOn = (d) => dayPercent(active.filter((m) => m.day === d), goalsById);
  const planOf = (d) => plans.find((p) => p.day === d);

  const todays = active.filter((m) => m.day === day).flatMap((m) => m.tasks.map((task) => ({ task, goal: goalsById.get(String(m.goal)) })));
  const open = todays.filter(({ task }) => taskStatus(task) === "todo" || taskStatus(task) === "skipped");
  const skipped = todays.filter(({ task }) => taskStatus(task) === "skipped").length;
  const percent = percentOn(day);

  // Low days in a row up to yesterday (rest days are allowed, so they're passed over).
  let daysInARow = 0;
  for (let i = 1; i <= 3; i += 1) {
    const d = addDays(day, -i);
    if (planOf(d)?.rest || percentOn(d) == null) continue;
    if (percentOn(d) >= 50) break;
    daysInARow += 1;
  }

  const easyDay = planOf(day)?.rest || planOf(day)?.light?.mode || mark;
  const skipping = percent != null && open.length > 0 && percent < 60 && (skipped >= 2 || (percent < 35 && daysInARow >= 1));
  // Two evenings in a row are enough; then a day of quiet, or it's just noise.
  const quiet = [1, 2].every((i) => planOf(addDays(day, -i))?.nudge?.title);
  if (easyDay || !skipping || quiet) {
    await finish(user._id, day, "nudge");
    return 0;
  }

  const smallest = [...open].sort((a, b) => a.task.minutes - b.task.minutes)[0];
  const recent = await recentLines(user._id, day);
  const ai = await nudgeText({
    userId: user._id,
    day,
    input: {
      percentDoneToday: percent,
      skippedToday: skipped,
      daysInARow,
      openTasks: open.slice(0, 5).map(({ task }) => task.title),
      smallestTask: { title: smallest.task.title, minutes: smallest.task.minutes },
      goal: smallest.goal.title,
      daysToDeadline: smallest.goal.deadline ? daysBetween(day, toDayKey(smallest.goal.deadline)) : null,
      recentNotificationTitles: recent,
    },
  });
  const text = compose(ai, NUDGE_LINES, {
    user,
    recent,
    open: open.length,
    smallest: smallest.task.title.replace(/^First step only: /, ""),
    minutes: smallest.task.minutes,
  });
  await finish(user._id, day, "nudge", text);
  await sendPush(user._id, { title: text.title, body: text.body, tag: `nudge-${day}`, url: "/dashboard" }, { ttl: 2 * 3600 });
  return 1;
};

export const runNudges = async (now = new Date()) => {
  // Only people who can be reached.
  const reachable = await PushSubscription.distinct("user");
  if (!reachable.length) return 0;
  const userIds = await User.distinct("_id", { _id: { $in: reachable }, "notifications.nudge": { $ne: false } });
  return forEachDue(userIds, "nudge", EVENING, now, nudgeIfSkipping);
};

export const runTimedPlans = async (now = new Date()) => {
  await Promise.all([runMorningPlans(now), runNudges(now)]);
};

export const startDailyPlanScheduler = () => {
  cron.schedule("* * * * *", () => runTimedPlans().catch((e) => console.error(`Daily plans: ${e.message}`)), {
    name: "daily-plan",
    noOverlap: true,
  });
  // Right away (Mongoose waits for the connection): old goals must not read as drafts.
  markOldGoalsForReview()
    .then((n) => n && console.log(`Goal setup: ${n} older goal(s) marked for review.`))
    .catch((e) => console.error(`Marking old goals failed: ${e.message}`));
  setTimeout(async () => {
    try {
      // Goals saved before progress was task-based get their numbers once.
      const backfilled = await backfillGoalProgress();
      if (backfilled) console.log(`Goal progress: calculated for ${backfilled} goal(s).`);
      const refreshed = await refreshStaleRoadmaps();
      if (refreshed) console.log(`Roadmaps: ${refreshed} old template roadmap(s) given goal-specific phases.`);
    } catch (e) {
      console.error(`Startup maintenance failed: ${e.message}`);
    }
  }, 5000);
  console.log(`Daily plan: made at ${String(PLAN_HOUR).padStart(2, "0")}:00 if the server is running, or on the first open after that.`);
};
