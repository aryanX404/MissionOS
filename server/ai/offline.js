// The offline planner: no network, no cost. Used when AI_PROVIDER=offline,
// when no Gemini key is set, after the daily cap, and whenever Gemini fails.
import { templateGoalTasks, fitToBudget } from "../services/ai/templatePlanner.js";

export const label = "Offline planner";

// "ROS 2 Humble installed, basic Python, did turtlesim" -> clauses of
// significant words. A task is left out when it covers most of one clause
// ("Install ROS 2 Humble on Ubuntu…"): the user already knows that.
const stem = (w) => w.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5);
const STOP = new Set(["about", "basic", "with", "the", "and", "have", "done", "know", "some", "from", "into", "comfo"]);
const words = (text) => text.split(/\s+/).map(stem).filter((w) => w.length >= 4 && !STOP.has(w));

export const alreadyKnown = (title, startingLevel = "") => {
  if (!startingLevel.trim()) return false;
  const titleWords = new Set(words(title));
  return startingLevel
    .split(/[,;.\n]|\band\b/i)
    .map(words)
    .filter((clause) => clause.length >= 2)
    .some((clause) => clause.filter((w) => titleWords.has(w)).length / clause.length >= 2 / 3);
};

// New tasks for the minutes left next to the tasks that came back.
// contexts: what dailyPlanService knows about each goal (goal, phase, carried...)
export const offlinePlan = (contexts) => {
  const goals = contexts.map((ctx) => {
    const plan = templateGoalTasks(ctx.goal, ctx);
    const titles = new Set(ctx.carried.map((t) => t.title.toLowerCase()));
    const tasks = plan.tasks
      .filter((t) => !titles.has(t.title.toLowerCase()) && !alreadyKnown(t.title, ctx.goal.startingLevel))
      .map((t) => ({ ...t, minutes: Math.min(45, t.minutes), why: "" }));
    return {
      goalId: String(ctx.goal._id),
      title: plan.title,
      tasks: tasks.length ? fitToBudget(tasks, ctx.minutesForNew) : [],
      journeySummary: null,
      phaseItemsDone: [],
    };
  });

  const back = contexts.reduce((sum, c) => sum + c.carried.length, 0);
  const message = back
    ? `${back} unfinished task${back === 1 ? " is" : "s are"} back on the list. Hardest first, then it only gets easier.`
    : "Hardest first, then it only gets easier.";

  return { message, goals };
};

// After 13:00: if the open work no longer fits, move the longest open task
// of a goal to tomorrow. input: see middayInput in services/middayService.js
export const offlineMidday = (input) => {
  const changes = [];
  for (const goal of input.goals) {
    const open = goal.tasks.filter((t) => t.status === "todo");
    const openMinutes = open.reduce((s, t) => s + t.minutes, 0);
    const budgetLeft = goal.hoursPerDay * 60 * input.dayLeftShare;
    if (open.length >= 2 && openMinutes > budgetLeft) {
      const longest = [...open].sort((a, b) => b.minutes - a.minutes)[0];
      changes.push({ goalId: goal.goalId, moveToTomorrow: [longest.taskId], add: [] });
    }
  }

  const done = input.goals.reduce((s, g) => s + g.tasks.filter((t) => t.status === "done").length, 0);
  const total = input.goals.reduce((s, g) => s + g.tasks.length, 0);
  const message = changes.length
    ? `${done} of ${total} done so far. Moving the biggest open task${changes.length > 1 ? "s" : ""} to tomorrow keeps the rest doable.`
    : `${done} of ${total} done so far. The rest still fits today.`;
  return { message, changes };
};
