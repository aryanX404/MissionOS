import express from "express";
import protect from "../middlewares/authMiddleware.js";
import {
  getEntries,
  createEntry,
  updateEntry,
  deleteEntry,
} from "../controllers/journalController.js";

const router = express.Router();

router.use(protect);

router.route("/").get(getEntries).post(createEntry);
router.route("/:id").patch(updateEntry).delete(deleteEntry);

export default router;
