import express from "express";
import protect from "../middlewares/authMiddleware.js";
import { getDashboard } from "../controllers/dashboardController.js";
import { getAnalytics } from "../controllers/analyticsController.js";
import { aiStatus } from "../controllers/coachController.js";

// Small read-only endpoints that each power one screen.
const router = express.Router();

// protect is added per route (not router.use) because this router is
// mounted at /api, and router.use would also catch unknown /api URLs.
router.get("/dashboard", protect, getDashboard);
router.get("/analytics", protect, getAnalytics);
router.get("/ai/status", protect, aiStatus);

export default router;
