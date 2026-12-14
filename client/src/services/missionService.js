import { get, post, patch } from "./api";
import { todayKey } from "../utils/date";

export const getTodayMissions = () => get("/missions/today", { day: todayKey() });
export const getGoalMission = (goalId) => get(`/missions/goal/${goalId}`, { day: todayKey() });
export const toggleTask = (missionId, taskId, completed) =>
  patch(`/missions/${missionId}/tasks/${taskId}`, { completed });
export const addTask = (missionId, task) => post(`/missions/${missionId}/tasks`, task);
export const regenerateMission = (missionId) => post(`/missions/${missionId}/regenerate`);
