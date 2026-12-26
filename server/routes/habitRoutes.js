import express from "express";
import protect from "../middlewares/authMiddleware.js";
import {
  getHabits,
  createHabit,
  updateHabit,
  deleteHabit,
  toggleHabit,
} from "../controllers/habitController.js";

const router = express.Router();

router.use(protect);

router.route("/").get(getHabits).post(createHabit);
router.route("/:id").patch(updateHabit).delete(deleteHabit);
router.post("/:id/toggle", toggleHabit);

export default router;
