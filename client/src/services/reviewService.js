import { get, post } from "./api";
import { todayKey } from "../utils/date";

// { start, log, week, notYet }
// log: the written review; null when nothing happened, or until the week is over (notYet).
// week: the week in numbers, { percent, before, planned, done, minutes, days, habitDays }.
export const getWeekReview = (start) => get("/review/week", { day: todayKey(), ...(start ? { start } : {}) });
// action: "apply" (changes the goal's hours/day) | "ignore"
export const answerWeekSuggestion = (start, action) => post(`/review/week/${start}/suggestion`, { action, day: todayKey() });
