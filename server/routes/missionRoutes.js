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
  saveDayNote,
  regenerateMission,
} from "../controllers/missionController.js";

const router = express.Router();

router.use(protect);

router.get("/today", getTodayMissions);
router.post("/today/plan", planToday);
router.get("/history", getMissionHistory);
router.put("/notes/:day", saveDayNote);
router.get("/goal/:goalId", getGoalMission);
router.post("/:id/tasks", addTask);
router.put("/:id/tasks", restoreTasks);
router.patch("/:id/tasks/:taskId", toggleTask);
router.delete("/:id/tasks/:taskId", deleteTask);
router.post("/:id/regenerate", regenerateMission);

export default router;
