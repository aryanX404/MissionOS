// A task's status: "todo" | "done" | "skipped" | "moved" (older tasks only have `completed`).
export const statusOf = (task) =>
  task.status && task.status !== "todo" ? task.status : task.completed ? "done" : "todo";

// Tasks that count for "X of Y done": skipped / moved ones leave the total.
export const countTasks = (tasks) => {
  const open = tasks.filter((t) => ["todo", "done"].includes(statusOf(t)));
  return { done: open.filter((t) => statusOf(t) === "done").length, total: open.length };
};
