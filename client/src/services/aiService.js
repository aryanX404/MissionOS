import { get, post } from "./api";
import { todayKey } from "../utils/date";

// { provider, label }: "Gemini" or "Offline planner"
export const getAIStatus = () => get("/ai/status");
// The midday check-in: made once a day after 13:00 if it's on in Settings.
export const getMidday = () => post("/ai/midday", { day: todayKey() });
export const applyMidday = () => post("/ai/midday/apply", { day: todayKey() });
export const dismissMidday = () => post("/ai/midday/dismiss", { day: todayKey() });
