import express from "express";
import protect from "../middlewares/authMiddleware.js";
import { getWeek, answerSuggestion } from "../controllers/weekController.js";

const router = express.Router();
router.use(protect);
router.get("/week", getWeek);
router.post("/week/:start/suggestion", answerSuggestion);

export default router;
