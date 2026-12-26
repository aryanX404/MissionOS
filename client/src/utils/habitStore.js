// Habits appear on Today and on /habits, each with its own cached copy
// (utils/cache.js). These keep both copies in step, so a habit ticked on
// Today is already ticked when you open Habits.
import { peek, write } from "./cache";
import { todayKey } from "./date";

export const HABITS_KEY = "habits";
export const todayCacheKey = () => `today:${todayKey()}`;

const writeIfLoaded = (key, updater) => {
  if (peek(key) !== undefined) write(key, updater);
};

// Apply `updater(habit) => habit` to one habit everywhere.
export const updateHabitEverywhere = (id, updater) => {
  const map = (list) => list.map((h) => (h._id === id ? updater(h) : h));
  writeIfLoaded(HABITS_KEY, map);
  writeIfLoaded(todayCacheKey(), (data) => ({ ...data, habits: map(data.habits || []) }));
};

export const removeHabitEverywhere = (id) => {
  const drop = (list) => list.filter((h) => h._id !== id);
  writeIfLoaded(HABITS_KEY, drop);
  writeIfLoaded(todayCacheKey(), (data) => ({ ...data, habits: drop(data.habits || []) }));
};

// Put a habit (new, or back after Undo) in its place, ordered by creation.
export const addHabitEverywhere = (habit) => {
  const add = (list) =>
    [...list.filter((h) => h._id !== habit._id), habit].sort((a, b) =>
      String(a.createdAt || "").localeCompare(String(b.createdAt || "")),
    );
  writeIfLoaded(HABITS_KEY, add);
  writeIfLoaded(todayCacheKey(), (data) => ({ ...data, habits: add(data.habits || []) }));
};
