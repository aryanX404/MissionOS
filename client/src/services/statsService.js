import { get } from "./api";
import { todayKey } from "../utils/date";

export const getDashboard = () => get("/dashboard", { day: todayKey() });
export const getAnalytics = (days = 30) => get("/analytics", { day: todayKey(), days });
export const getAIStatus = () => get("/ai/status");
