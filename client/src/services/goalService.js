import { get, post, put, patch, del } from "./api";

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

// Roadmap (milestones). There's no "regenerate": it's made in goal setup and
// changes only through applyPlan.
export const getRoadmap = (goalId, day) => get(`/goals/${goalId}/roadmap`, { day });

// Goal setup (steps 2-6). createGoal makes the draft (step 1).
export const getLevelQuestions = (goalId, day) => post(`/goals/${goalId}/intake/questions`, { day });
export const saveLevel = (goalId, level) => put(`/goals/${goalId}/intake/level`, level);
export const getSmartQuestions = (goalId, day) => post(`/goals/${goalId}/intake/smart/questions`, { day });
export const saveSmart = (goalId, target) => put(`/goals/${goalId}/intake/smart`, target);
export const checkFeasibility = (goalId, { deadline, hoursPerDay, day }) =>
  post(`/goals/${goalId}/intake/feasibility`, { deadline, hoursPerDay, day });
export const proposePlan = (goalId, day) => post(`/goals/${goalId}/intake/plan`, { day });
export const saveDraftPlan = (goalId, draft) => put(`/goals/${goalId}/intake/draft`, draft);
export const lockPlan = (goalId, day) => post(`/goals/${goalId}/plan/lock`, { day });

// The plan: { roadmap, months, days, week, versions, ... }, changes, history.
export const getPlan = (goalId, day) => get(`/goals/${goalId}/plan`, { day });
export const applyPlan = (goalId, { milestones, baseVersion, reason, day }) =>
  post(`/goals/${goalId}/plan/apply`, { milestones, baseVersion, reason, day });
// Fills in the weeks of milestones that have none -> { roadmap, months }
export const fillPlanWeeks = (goalId, day) => post(`/goals/${goalId}/plan/weeks`, { day });
export const getPlanVersions = (goalId) => get(`/goals/${goalId}/plan/versions`);
export const restorePlanVersion = (goalId, version, baseVersion, day) =>
  post(`/goals/${goalId}/plan/versions/${version}/restore`, { baseVersion, day });
// "Already know this" on a roadmap item -> { goal, roadmap }
export const setItemKnown = (goalId, phaseId, item, known, day) =>
  patch(`/goals/${goalId}/roadmap/${phaseId}/known`, { item, known, day });

// Review chat: plain answers, plus suggestions that change nothing until Apply.
export const getGoalChat = (goalId) => get(`/goals/${goalId}/chat`);
export const sendGoalChat = (goalId, message, day) => post(`/goals/${goalId}/chat`, { message, day });
export const applyGoalChat = (goalId, messageId, day) => post(`/goals/${goalId}/chat/${messageId}/apply`, { day });
export const ignoreGoalChat = (goalId, messageId) => post(`/goals/${goalId}/chat/${messageId}/ignore`, {});

// The week: accept (optionally edited), tick targets, settle the week's end.
export const acceptWeek = (goalId, weekId, changes = {}) => post(`/goals/${goalId}/weeks/${weekId}/accept`, changes);
export const tickWeekTarget = (goalId, weekId, index, done) =>
  patch(`/goals/${goalId}/weeks/${weekId}/targets/${index}`, { done });
export const previewExtend = (goalId, weekId) => get(`/goals/${goalId}/weeks/${weekId}/extend`);
// choice: "extend" | "moveOn"
export const endWeek = (goalId, weekId, choice, day) => post(`/goals/${goalId}/weeks/${weekId}/end`, { choice, day });
export const celebrateSeen = (goalId) => post(`/goals/${goalId}/celebrate/seen`, {});
