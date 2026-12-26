import express from "express";
import protect from "../middlewares/authMiddleware.js";
import {
  getTodayMissions,
  getGoalMission,
  getMissionHistory,
  toggleTask,
  addTask,
  regenerateMission,
} from "../controllers/missionController.js";

const router = express.Router();

router.use(protect);

router.get("/today", getTodayMissions);
router.get("/history", getMissionHistory);
router.get("/goal/:goalId", getGoalMission);
router.post("/:id/tasks", addTask);
router.patch("/:id/tasks/:taskId", toggleTask);
router.post("/:id/regenerate", regenerateMission);

export default router;
