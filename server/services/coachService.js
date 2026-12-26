// The coach: free-text messages answered by the AI with the user's real day
// in view. It may PROPOSE changes to today's plan (keep these tasks, move
// those to tomorrow, add one); nothing changes until the user taps Apply.

import Goal from "../models/Goal.js";
import Habit from "../models/Habit.js";
import DayPlan from "../models/DayPlan.js";
import DailyMission, { taskStatus, setTaskStatus } from "../models/DailyMission.js";
import { coachAnswer } from "../ai/index.js";
import { liveProgress, syncGoalProgressLater } from "./progressService.js";
import { habitStats } from "./habitStats.js";
import { buildSnapshot } from "./snapshotService.js";
import { templateCoachReply } from "./ai/templatePlanner.js";
import { addDays, daysBetween, toDayKey } from "../utils/date.js";

const localTime = (tz) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: tz || "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date());

// "I only have 45 minutes" -> 45; "1.5 hours" -> 90. null if no time is mentioned.
export const minutesIn = (text) => {
  const m = /(\d+(?:\.\d+)?)\s*(hours?|hrs?|h|minutes?|mins?|m)\b/i.exec(text || "");
  if (!m) return null;
  const n = Number(m[1]);
  return /^h/i.test(m[2]) ? Math.round(n * 60) : Math.round(n);
};

// What the AI sees. Small on purpose (free-tier tokens).
const coachInput = async (user, day, message, history) => {
  const [goals, missions, habits, week, dayPlan] = await Promise.all([
    Goal.find({ user: user._id, status: "active" }).sort({ createdAt: 1 }).lean(),
    DailyMission.find({ user: user._id, day }).lean(),
    Habit.find({ user: user._id, archived: false }).lean(),
    DailyMission.find({ user: user._id, day: { $gte: addDays(day, -7), $lt: day } }, { tasks: 1 }).lean(),
    DayPlan.findOne({ user: user._id, day }, { rest: 1 }).lean(),
  ]);
  const progress = await liveProgress(goals);
  const pastTasks = week.flatMap((m) => m.tasks);

  const tasks = missions.flatMap((m) =>
    m.tasks.map((t) => ({ taskId: String(t._id), goalId: String(m.goal), title: t.title, minutes: t.minutes, status: taskStatus(t) })),
  );

  const input = {
    now: `${day} ${localTime(user.timezone)}`,
    restDay: Boolean(dayPlan?.rest),
    goals: goals.map((g) => {
      const live = progress.get(String(g._id));
      return {
        goalId: String(g._id),
        title: g.title,
        priority: g.priority,
        deadline: g.deadline ? toDayKey(g.deadline) : null,
        daysLeft: g.deadline ? daysBetween(day, toDayKey(g.deadline)) : null,
        hoursPerDay: g.estimatedDailyHours || 2,
        progressPercent: live.progress,
        phase: live.phase ? { number: live.phase.phaseNumber, of: live.phaseCount, title: live.phase.title, items: live.phase.focus } : null,
        onTrackForDeadline: g.reality ? g.reality.realistic : null,
        journeySummary: (g.journeySummary || "").slice(0, 700),
      };
    }),
    todayTasks: tasks,
    openMinutes: tasks.filter((t) => t.status === "todo").reduce((s, t) => s + t.minutes, 0),
    habitsToday: habits.map((h) => {
      const s = habitStats(h, day);
      return { name: h.name, doneToday: s.doneToday, streak: s.streak, last7: s.week.filter((d) => d.done).length };
    }),
    last7Days: {
      tasksDone: pastTasks.filter((t) => taskStatus(t) === "done").length,
      tasksPlanned: pastTasks.filter((t) => taskStatus(t) !== "moved").length,
      skipped: pastTasks.filter((t) => taskStatus(t) === "skipped").length,
    },
    conversation: history.map((m) => ({ role: m.role, text: m.content.slice(0, 600) })),
    message,
  };
  return { input, tasks, goals, progress };
};

// Make a proposal consistent: only open tasks, every open task either kept or
// moved, kept tasks within the time the user mentioned. null if it changes nothing.
const cleanProposal = (proposal, tasks, goals, message) => {
  if (!proposal) return null;
  const open = tasks.filter((t) => t.status === "todo");
  const openIds = new Set(open.map((t) => t.taskId));
  let keep = proposal.keepTaskIds.filter((id) => openIds.has(id));
  let move = proposal.moveToTomorrow.filter((id) => openIds.has(id) && !keep.includes(id));
  if (keep.length && !move.length) move = open.map((t) => t.taskId).filter((id) => !keep.includes(id));
  if (!keep.length && move.length) keep = open.map((t) => t.taskId).filter((id) => !move.includes(id));

  const budget = minutesIn(message);
  const add = proposal.add.filter((a) => goals.some((g) => String(g._id) === a.goalId));
  if (budget) {
    const byId = new Map(open.map((t) => [t.taskId, t]));
    let used = add.reduce((s, a) => s + a.minutes, 0);
    keep = keep.filter((id) => {
      const fits = used + byId.get(id).minutes <= budget;
      if (fits) used += byId.get(id).minutes;
      else move.push(id);
      return fits;
    });
  }
  if (!move.length && !add.length) return null;
  return { summary: proposal.summary, keepTaskIds: keep, moveToTomorrow: [...new Set(move)], add };
};

// Offline: when a time is mentioned, keep open tasks in order until it's used up.
const offlineProposal = (tasks, message) => {
  const budget = minutesIn(message);
  if (!budget) return null;
  const open = tasks.filter((t) => t.status === "todo");
  let used = 0;
  const keep = [];
  const move = [];
  open.forEach((t) => {
    if (used + t.minutes <= budget) {
      keep.push(t);
      used += t.minutes;
    } else move.push(t);
  });
  if (!move.length) return null;
  return {
    reply: `With ${budget} minutes, do ${keep.length ? keep.map((t) => `"${t.title}" (${t.minutes}m)`).join(" and ") : "nothing new: rest"}. If you tap Apply, ${move.length === 1 ? "the other task moves" : `the other ${move.length} tasks move`} to tomorrow.`,
    proposal: {
      summary: `Keep ${used} minutes of tasks, move ${move.length} to tomorrow`,
      keepTaskIds: keep.map((t) => t.taskId),
      moveToTomorrow: move.map((t) => t.taskId),
      add: [],
    },
  };
};

// -> { content, source, proposal }
export const coachReply = async (user, day, message, history) => {
  const { input, tasks, goals } = await coachInput(user, day, message, history);
  const ai = await coachAnswer({ userId: user._id, day, input });
  if (ai) {
    return { content: ai.reply, source: "ai", proposal: cleanProposal(ai.proposal, tasks, goals, message) };
  }
  const timed = offlineProposal(tasks, message);
  if (timed) return { content: timed.reply, source: "offline", proposal: timed.proposal };
  const snapshot = await buildSnapshot(user, day);
  return { content: templateCoachReply(snapshot, message), source: "offline", proposal: null };
};

// Apply a proposal to that day's plan: move tasks to tomorrow, add new ones.
export const applyProposal = async (userId, proposal) => {
  const missions = await DailyMission.find({ user: userId, day: proposal.day });
  const move = new Set(proposal.moveToTomorrow);
  const changed = new Set();

  for (const m of missions) {
    m.tasks.forEach((t) => {
      if (move.has(String(t._id)) && taskStatus(t) === "todo") {
        setTaskStatus(t, "moved");
        changed.add(m);
      }
    });
    proposal.add
      .filter((a) => a.goalId === String(m.goal))
      .forEach((a) => {
        m.tasks.push({ title: a.title, minutes: a.minutes, reason: "Suggested by your coach" });
        changed.add(m);
      });
  }
  await Promise.all(
    [...changed].map((m) => {
      m.syncStatus();
      return m.save();
    }),
  );
  [...changed].forEach((m) => syncGoalProgressLater(m.goal));
  return changed.size;
};
