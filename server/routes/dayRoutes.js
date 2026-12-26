import express from "express";
import protect from "../middlewares/authMiddleware.js";
import { getDay, getDays } from "../controllers/dayController.js";

// What was done on each day: the calendar's rings and its day pages.
const router = express.Router();
router.use(protect);
router.get("/", getDays);
router.get("/:day", getDay);

export default router;
