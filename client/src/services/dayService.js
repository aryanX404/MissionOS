import { get } from "./api";

// What was done on each day. Only days with something to show are included:
// { "2026-12-26": { percent, rest, goals, habits } }  (goals / habits: how many started)
export const getDays = (from, to) => get("/days", { from, to });
export const getDay = (day) => get(`/days/${day}`);
