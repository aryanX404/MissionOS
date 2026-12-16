import { get, post, patch, del } from "./api";
import { todayKey } from "../utils/date";

export const getHabits = () => get("/habits", { day: todayKey() });
export const createHabit = (habit) => post("/habits", { ...habit, day: todayKey() });
export const updateHabit = (id, updates) => patch(`/habits/${id}`, { ...updates, day: todayKey() });
// Delete with undo: archive first (hidden everywhere), delete when the toast expires.
export const archiveHabit = (id, archived = true) => updateHabit(id, { archived });
export const deleteHabit = (id) => del(`/habits/${id}`);
// Sets the habit done / not done on `day` (safe to repeat).
export const setHabitDone = (id, day, done) => post(`/habits/${id}/toggle`, { day, today: todayKey(), done });
export const toggleHabit = (id, day = todayKey()) => post(`/habits/${id}/toggle`, { day, today: todayKey() });
