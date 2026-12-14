import { XP_PER_TASK, XP_PER_HABIT } from "../../constants/xp";

// Recompute "today" totals on the client after a task or habit is ticked,
// so the dashboard updates instantly without reloading everything.
export const summarize = (data, missions) => {
  const tasks = missions.flatMap((m) => m.tasks);
  const done = tasks.filter((t) => t.completed).length;
  const habitsDone = data.habits.filter((h) => h.doneToday).length;

  // The streak counts days with at least one completed task.
  // Going from 0 -> 1 done today extends it; going back to 0 undoes that.
  let streak = data.streak;
  if (data.today.done === 0 && done > 0) streak += 1;
  if (data.today.done > 0 && done === 0) streak = Math.max(0, streak - 1);

  return {
    ...data,
    missions,
    today: {
      ...data.today,
      total: tasks.length,
      done,
      percentage: tasks.length ? Math.round((done / tasks.length) * 100) : 0,
    },
    xpToday: done * XP_PER_TASK + habitsDone * XP_PER_HABIT,
    streak,
  };
};
