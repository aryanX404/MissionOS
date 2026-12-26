import CoachMessage from "../models/CoachMessage.js";
import { buildSnapshot } from "../services/snapshotService.js";
import { generateCoachReply, getAIStatus } from "../services/ai/planner.js";
import { dayKeyFrom } from "../utils/date.js";
import { httpError } from "../middlewares/errorMiddleware.js";

// GET /api/coach/messages
export const getMessages = async (req, res) => {
  const messages = await CoachMessage.find({ user: req.user.id })
    .sort({ createdAt: 1 })
    .limit(200);
  res.json(messages);
};

// POST /api/coach/messages  { content, day }
export const sendMessage = async (req, res) => {
  const content = req.body.content?.trim();
  if (!content) throw httpError(400, "Message can't be empty.");

  // Last 10 messages give the AI the conversation context.
  const history = await CoachMessage.find({ user: req.user.id })
    .sort({ createdAt: -1 })
    .limit(10);

  const snapshot = await buildSnapshot(req.user, dayKeyFrom(req.body.day));
  // The coach doesn't need full mission documents, just the summary.
  delete snapshot.missions;

  const userMessage = await CoachMessage.create({
    user: req.user.id,
    role: "user",
    content,
  });

  const { result, source } = await generateCoachReply(
    snapshot,
    content,
    history.reverse(),
  );

  const reply = await CoachMessage.create({
    user: req.user.id,
    role: "assistant",
    content: result,
    source,
  });

  res.status(201).json({ userMessage, reply });
};

// DELETE /api/coach/messages  -> clear the conversation
export const clearMessages = async (req, res) => {
  await CoachMessage.deleteMany({ user: req.user.id });
  res.json({ message: "Conversation cleared." });
};

// GET /api/ai/status  -> which planner is active (for the UI badge)
export const aiStatus = (req, res) => {
  res.json(getAIStatus());
};
