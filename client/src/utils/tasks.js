// A task's status: "todo" | "done" | "skipped" | "moved" (older tasks only have `completed`).
export const statusOf = (task) =>
  task.status && task.status !== "todo" ? task.status : task.completed ? "done" : "todo";

// The order on screen: open tasks as planned (hardest first), then what's done,
// then what's skipped or waits for tomorrow.
const PLACE = { todo: 0, done: 1, skipped: 2, moved: 3 };
export const openFirst = (tasks) => [...tasks].sort((a, b) => PLACE[statusOf(a)] - PLACE[statusOf(b)]);

export const hasOpen = (mission) => mission.tasks.some((t) => statusOf(t) === "todo");

// Tasks that count for "X of Y done": skipped / moved ones leave the total.
export const countTasks = (tasks) => {
  const open = tasks.filter((t) => ["todo", "done"].includes(statusOf(t)));
  return { done: open.filter((t) => statusOf(t) === "done").length, total: open.length };
};
