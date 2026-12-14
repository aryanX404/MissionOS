import { get, post, patch, del } from "./api";

// Goals
export const getGoals = (category) => get("/goals", category ? { category } : {});
export const getGoalById = (id) => get(`/goals/${id}`);
export const createGoal = (goal) => post("/goals", goal);
export const updateGoal = (id, updates) => patch(`/goals/${id}`, updates);
export const deleteGoal = (id) => del(`/goals/${id}`);

// Milestones
export const addMilestone = (goalId, milestone) => post(`/goals/${goalId}/milestones`, milestone);
export const updateMilestone = (goalId, milestoneId, updates) =>
  patch(`/goals/${goalId}/milestones/${milestoneId}`, updates);
export const deleteMilestone = (goalId, milestoneId) =>
  del(`/goals/${goalId}/milestones/${milestoneId}`);

// Notes
export const addNote = (goalId, content) => post(`/goals/${goalId}/notes`, { content });
export const deleteNote = (goalId, noteId) => del(`/goals/${goalId}/notes/${noteId}`);

// Roadmap
export const getRoadmap = (goalId, day) => get(`/goals/${goalId}/roadmap`, { day });
export const generateRoadmap = (goalId, day) => post(`/goals/${goalId}/roadmap`, { day });
