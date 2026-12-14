import express from "express";

import {
  createGoal,
  getGoals,
  getGoalById,
  updateGoal,
  deleteGoal,
  addMilestone,
  updateMilestone,
  deleteMilestone,
  addNote,
  deleteNote,
  createRoadmap,
  getRoadmap,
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

router.route("/:id/roadmap")
      .get(getRoadmap)
      .post(createRoadmap);

export default router;
