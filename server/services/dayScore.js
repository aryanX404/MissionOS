// How much each task counts, the order tasks are listed in, and the day's
// percentage. Everything here is internal: the browser only ever gets the
// order and the finished percentage, never a weight.

import { taskStatus } from "../models/DailyMission.js";

const PRIORITY = { High: 1.5, Medium: 1, Low: 0.7 };

// Tasks without a weight (added by hand, or from before weights existed) are
// judged by their length.
const byLength = (minutes = 30) => (minutes <= 15 ? 1 : minutes <= 30 ? 2 : 3);
const weightOf = (task) => task.weight || byLength(task.minutes);
const hardnessOf = (task) => task.hard || byLength(task.minutes);

// A task's importance (1-5), scaled by how important its goal is.
export const taskScore = (task, goal) => weightOf(task) * (PRIORITY[goal?.priority] || 1);

// 0-100 for one day, by importance instead of by number of tasks; null when
// nothing counted. Skipped and untouched tasks count as not done. "moved"
// tasks don't count: only a change the user agreed to moves them.
//   missions: the day's DailyMission documents; goalsById: Map(id -> goal)
export const dayPercent = (missions, goalsById = new Map()) => {
  let total = 0;
  let done = 0;
  missions.forEach((m) => {
    const goal = goalsById.get(String(m.goal?._id || m.goal));
    m.tasks.forEach((t) => {
      const status = taskStatus(t);
      if (status === "moved") return;
      const score = taskScore(t, goal);
      total += score;
      if (status === "done") done += score;
    });
  });
  return total ? Math.round((done / total) * 100) : null;
};

// Hardest first, then the most important.
export const hardestFirst = (tasks) =>
  [...tasks].sort((a, b) => hardnessOf(b) - hardnessOf(a) || weightOf(b) - weightOf(a));

// Goals in the order they should be tackled: the one with the hardest work first.
export const orderMissions = (missions, goalsById = new Map()) => {
  const rank = (m) => {
    const goal = goalsById.get(String(m.goal?._id || m.goal));
    return {
      hard: Math.max(0, ...m.tasks.map(hardnessOf)),
      score: m.tasks.reduce((sum, t) => sum + taskScore(t, goal), 0),
    };
  };
  return missions
    .map((mission) => ({ mission, ...rank(mission) }))
    .sort((a, b) => b.hard - a.hard || b.score - a.score)
    .map(({ mission }) => mission);
};

// Without the internal fields, for every task sent to the browser.
export const publicTask = (task) => {
  // eslint-disable-next-line no-unused-vars
  const { weight, hard, ...rest } = task.toObject ? task.toObject() : task;
  return rest;
};

export const publicMission = (mission) =>
  mission && {
    ...(mission.toObject ? mission.toObject() : mission),
    tasks: mission.tasks.map(publicTask),
  };
