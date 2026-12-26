import { get, post, patch, put, del } from "./api";
import { todayKey } from "../utils/date";

// The browser's time zone, so the server can make the plan at 05:00 local time.
const timeZone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return undefined;
  }
};

// Reads today's plan. The server makes it at 05:00 (or on the first visit after).
export const getTodayMissions = () => get("/missions/today", { day: todayKey(), tz: timeZone() });
// Make today's plan now, before 05:00.
export const planToday = () => post("/missions/today/plan", { day: todayKey() });
export const getGoalMission = (goalId) => get(`/missions/goal/${goalId}`, { day: todayKey() });
// status: "todo" | "done" | "skipped"
export const setTaskStatus = (missionId, taskId, status) =>
  patch(`/missions/${missionId}/tasks/${taskId}`, { status });
export const toggleTask = (missionId, taskId, completed) =>
  setTaskStatus(missionId, taskId, completed ? "done" : "todo");
// Returns { ok, task } with the saved task (its real _id).
export const addTask = (missionId, task) => post(`/missions/${missionId}/tasks`, task);
export const deleteTask = (missionId, taskId) => del(`/missions/${missionId}/tasks/${taskId}`);
// Edit an AI task's title / minutes, or swap it for another of the same size.
export const editTask = (missionId, taskId, changes) => patch(`/missions/${missionId}/tasks/${taskId}/details`, changes);
export const swapTask = (missionId, taskId) => post(`/missions/${missionId}/tasks/${taskId}/swap`);
// Undo after remove / swap puts the old list back.
export const restoreTasks = (missionId, tasks, title) => put(`/missions/${missionId}/tasks`, { tasks, title });
// Rest day: at most one a week; the streak isn't broken.
export const setRestDay = (rest) => post("/missions/today/rest", { day: todayKey(), rest });
// "Light day": half | quarter (just 15 minutes) | rest. The dropped minutes
// are made up over the rest of the week.
export const lightDay = (mode) => post("/missions/today/light", { day: todayKey(), mode });
