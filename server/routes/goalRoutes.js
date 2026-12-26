import express from "express";

import {
  createGoal,
  chatMessages,
  chatSend,
  chatApply,
  chatIgnore,
  weekAccept,
  weekTarget,
  weekExtendPreview,
  weekEnd,
  celebrateSeen,
  getGoals,
  getGoalById,
  updateGoal,
  deleteGoal,
  addMilestone,
  updateMilestone,
  deleteMilestone,
  addNote,
  deleteNote,
  getRoadmap,
  setItemKnown,
  intakeQuestions,
  intakeLevel,
  intakeSmartQuestions,
  intakeSmart,
  intakeFeasibility,
  intakePlan,
  intakeDraft,
  lockPlan,
  getPlan,
  applyPlan,
  fillWeeks,
  planVersions,
  restoreVersion,
} from "../controllers/goalController.js";

import protect from "../middlewares/authMiddleware.js";

const router = express.Router();

router.use(protect);

router.route("/")
      .post(createGoal)
      .get(getGoals);

router.route("/:id")
      .get(getGoalById)
      .patch(updateGoal)
      .delete(deleteGoal);

router.post("/:id/milestones", addMilestone);
router.route("/:id/milestones/:milestoneId")
      .patch(updateMilestone)
      .delete(deleteMilestone);

router.post("/:id/notes", addNote);
router.delete("/:id/notes/:noteId", deleteNote);

// No "regenerate": a roadmap is made in goal setup and changes only via Apply.
router.get("/:id/roadmap", getRoadmap);

// Goal setup, steps 2-6
router.post("/:id/intake/questions", intakeQuestions);
router.put("/:id/intake/level", intakeLevel);
router.post("/:id/intake/smart/questions", intakeSmartQuestions);
router.put("/:id/intake/smart", intakeSmart);
router.post("/:id/intake/feasibility", intakeFeasibility);
router.post("/:id/intake/plan", intakePlan);
router.put("/:id/intake/draft", intakeDraft);

// The locked plan: changes, history, restore
router.post("/:id/plan/lock", lockPlan);
router.get("/:id/plan", getPlan);
router.post("/:id/plan/apply", applyPlan);
router.post("/:id/plan/weeks", fillWeeks);
router.get("/:id/plan/versions", planVersions);
router.post("/:id/plan/versions/:version/restore", restoreVersion);

// Review chat: answers, and suggestions that change nothing until Apply
router.route("/:id/chat").get(chatMessages).post(chatSend);
router.post("/:id/chat/:messageId/apply", chatApply);
router.post("/:id/chat/:messageId/ignore", chatIgnore);

// The week: accept/edit the proposal, tick targets, settle the week's end
router.post("/:id/weeks/:weekId/accept", weekAccept);
router.patch("/:id/weeks/:weekId/targets/:index", weekTarget);
router.get("/:id/weeks/:weekId/extend", weekExtendPreview);
router.post("/:id/weeks/:weekId/end", weekEnd);
router.post("/:id/celebrate/seen", celebrateSeen);

router.patch("/:id/roadmap/:phaseId/known", setItemKnown);

export default router;
