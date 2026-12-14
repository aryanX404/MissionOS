import { get, post, patch, del } from "./api";
import { todayKey } from "../utils/date";

export const getHabits = () => get("/habits", { day: todayKey() });
export const createHabit = (habit) => post("/habits", { ...habit, day: todayKey() });
export const updateHabit = (id, updates) => patch(`/habits/${id}`, { ...updates, day: todayKey() });
export const deleteHabit = (id) => del(`/habits/${id}`);
export const toggleHabit = (id, day = todayKey()) => post(`/habits/${id}/toggle`, { day, today: todayKey() });
