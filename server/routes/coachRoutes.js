import express from "express";
import protect from "../middlewares/authMiddleware.js";
import { getMessages, sendMessage, clearMessages, answerProposal, newChat } from "../controllers/coachController.js";

const router = express.Router();

router.use(protect);

router.route("/messages").get(getMessages).post(sendMessage).delete(clearMessages);
router.post("/messages/:id/proposal", answerProposal);
router.post("/new-chat", newChat);

export default router;
