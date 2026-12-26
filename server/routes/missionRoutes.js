import express from "express";
import protect from "../middlewares/authMiddleware.js";
import {
  getTodayMissions,
  planToday,
  getGoalMission,
  getMissionHistory,
  toggleTask,
  addTask,
  deleteTask,
  restoreTasks,
  editTask,
  swapTask,
  setRestDay,
  light,
} from "../controllers/missionController.js";

const router = express.Router();

router.use(protect);

router.get("/today", getTodayMissions);
router.post("/today/plan", planToday);
router.post("/today/rest", setRestDay);
router.post("/today/light", light);
router.get("/history", getMissionHistory);
router.get("/goal/:goalId", getGoalMission);
router.post("/:id/tasks", addTask);
router.put("/:id/tasks", restoreTasks);
router.patch("/:id/tasks/:taskId", toggleTask);
router.delete("/:id/tasks/:taskId", deleteTask);
router.patch("/:id/tasks/:taskId/details", editTask);
router.post("/:id/tasks/:taskId/swap", swapTask);
// No "regenerate": a whole day's tasks are never replaced in one tap.

export default router;
