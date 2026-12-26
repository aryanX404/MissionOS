import express from "express";
import protect from "../middlewares/authMiddleware.js";
import { getStatus, midday, middayApply, middayDismiss } from "../controllers/aiController.js";

const router = express.Router();
router.use(protect);

router.get("/status", getStatus);
router.post("/midday", midday);
router.post("/midday/apply", middayApply);
router.post("/midday/dismiss", middayDismiss);

export default router;
