// The offline planner: no network, no cost. Used when AI_PROVIDER=offline,
// when no Gemini key is set, after the daily cap, and whenever Gemini fails.
import { templateGoalTasks } from "../services/ai/templatePlanner.js";

export const label = "Offline planner";

// contexts: what dailyPlanService knows about each goal (goal, phase, yesterday...)
export const offlinePlan = (contexts) => {
  const goals = contexts.map((ctx) => {
    const plan = templateGoalTasks(ctx.goal, ctx);
    return {
      goalId: String(ctx.goal._id),
      title: plan.title,
      tasks: plan.tasks.map((t) => ({ ...t, why: "" })),
      journeySummary: null,
      phaseItemsDone: [],
    };
  });

  const minutes = goals.reduce((sum, g) => sum + g.tasks.reduce((s, t) => s + t.minutes, 0), 0);
  const carried = contexts.some((c) => (c.yesterday || []).some((t) => t.status !== "done"));
  const hours = Math.round((minutes / 60) * 10) / 10;
  const message = [
    `About ${hours} hour${hours === 1 ? "" : "s"} of work today.`,
    carried ? "Yesterday's open tasks are back first." : "",
  ]
    .filter(Boolean)
    .join(" ");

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
