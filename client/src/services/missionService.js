import { get, post, patch, put, del } from "./api";
import { todayKey } from "../utils/date";

// The browser's time zone, so the server can make the plan at 06:00 local time.
const timeZone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return undefined;
  }
};

// Reads today's plan. The server makes it at 06:00 (or on the first visit after).
export const getTodayMissions = () => get("/missions/today", { day: todayKey(), tz: timeZone() });
// Make today's plan now, before 06:00.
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
export const regenerateMission = (missionId) => post(`/missions/${missionId}/regenerate`);
// "Move to tomorrow" / "Skip" from the end-of-day card use setTaskStatus
// with "moved" / "skipped". Undo after remove / regenerate puts the old list back.
export const restoreTasks = (missionId, tasks, title) => put(`/missions/${missionId}/tasks`, { tasks, title });
// "How did today go?" (one line, sent to the planner)
export const saveDayNote = (day, note) => put(`/missions/notes/${day}`, { note });
