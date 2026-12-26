import express from "express";
import protect from "../middlewares/authMiddleware.js";
import { getCalendar, saveDays, clearDays } from "../controllers/availabilityController.js";

// The availability calendar: days with no time, a little, or half.
const router = express.Router();
router.use(protect);
router.route("/").get(getCalendar).put(saveDays);
router.post("/clear", clearDays);

export default router;
