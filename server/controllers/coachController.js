import CoachMessage from "../models/CoachMessage.js";
import { buildSnapshot } from "../services/snapshotService.js";
import { generateCoachReply, getAIStatus } from "../services/ai/planner.js";
import { dayKeyFrom } from "../utils/date.js";
import { startTimer } from "../utils/timing.js";
import { httpError } from "../middlewares/errorMiddleware.js";

// GET /api/coach/messages
export const getMessages = async (req, res) => {
  const messages = await CoachMessage.find({ user: req.user._id }).sort({ createdAt: 1 }).limit(200).lean();
  res.json(messages);
};

// POST /api/coach/messages  { content, day }
export const sendMessage = async (req, res) => {
  const timer = startTimer(res, "coach");
  const content = req.body.content?.trim();
  if (!content) throw httpError(400, "Message can't be empty.");

  // The last 10 messages (conversation context) and the day's snapshot, together.
  const [history, snapshot] = await timer.step(
    "read",
    Promise.all([
      CoachMessage.find({ user: req.user._id }, { role: 1, content: 1 }).sort({ createdAt: -1 }).limit(10).lean(),
      buildSnapshot(req.user, dayKeyFrom(req.body.day)),
    ]),
  );
  // The coach doesn't need full mission documents, just the summary.
  delete snapshot.missions;

  const { result, source } = await timer.step("reply", generateCoachReply(snapshot, content, history.reverse()));

  // Answer first, then save both messages (one round trip) in the background.
  const now = Date.now();
  const userMessage = new CoachMessage({ user: req.user._id, role: "user", content, createdAt: new Date(now) });
  const reply = new CoachMessage({
    user: req.user._id,
    role: "assistant",
    content: result,
    source,
    createdAt: new Date(now + 1),
  });

  timer.done();
  res.status(201).json({ userMessage, reply });

  CoachMessage.insertMany([userMessage, reply]).catch((error) =>
    console.error(`Saving coach messages failed: ${error.message}`),
  );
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
