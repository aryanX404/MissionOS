import express from "express";
import protect from "../middlewares/authMiddleware.js";
import {
  getCollege,
  saveProfile,
  createSubject,
  updateSubject,
  deleteSubject,
  createSlots,
  updateSlot,
  deleteSlot,
  setMark,
  saveExam,
  deleteExam,
  getPushKey,
  subscribePush,
  unsubscribePush,
} from "../controllers/collegeController.js";

const router = express.Router();

router.use(protect);

router.get("/", getCollege);
router.put("/profile", saveProfile);
router.post("/subjects", createSubject);
router.route("/subjects/:id").patch(updateSubject).delete(deleteSubject);
router.post("/slots", createSlots);
router.route("/slots/:id").patch(updateSlot).delete(deleteSlot);
router.put("/marks", setMark);
router.put("/exams", saveExam);
router.delete("/exams/:id", deleteExam);
router.route("/push").get(getPushKey).post(subscribePush).delete(unsubscribePush);

export default router;
