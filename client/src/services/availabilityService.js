import { get, put, post } from "./api";
import { todayKey } from "../utils/date";

// The availability calendar: days with no time, a little, or half the usual.
export const getCalendar = (from, weeks = 8) => get("/availability", { from, weeks, day: todayKey() });
// kind: event | travel | exam | sick | other (label: their own words for it); amount: none | little | half.
// Returns the calendar plus `changes`: goals whose timeline got worse.
export const markDays = (days, { kind, label, amount, repeat }, from) =>
  put("/availability", { days, kind, label, amount, repeat, from, day: todayKey() });
export const clearDays = (days, from) => post("/availability/clear", { days, from, day: todayKey() });
