import express from "express";
import protect from "../middlewares/authMiddleware.js";
import { getMessages, sendMessage, clearMessages } from "../controllers/coachController.js";

const router = express.Router();

router.use(protect);

router.route("/messages").get(getMessages).post(sendMessage).delete(clearMessages);

export default router;
