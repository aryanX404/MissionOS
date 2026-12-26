import CoachMessage from "../models/CoachMessage.js";
import User from "../models/User.js";
import { coachReply, applyProposal } from "../services/coachService.js";
import { getAIStatus } from "../services/ai/planner.js";
import { dayKeyFrom } from "../utils/date.js";
import { startTimer } from "../utils/timing.js";
import { httpError } from "../middlewares/errorMiddleware.js";

const KEEP_DAYS = 7;

// The current chat: the last 7 days, since "New chat". Messages from the old
// rule-based coach aren't shown.
const chatFilter = (user) => {
  const weekAgo = new Date(Date.now() - KEEP_DAYS * 86400000);
  const since = user.coachChatSince && user.coachChatSince > weekAgo ? user.coachChatSince : weekAgo;
  return { user: user._id, createdAt: { $gte: since }, source: { $ne: "template" } };
};

// GET /api/coach/messages
export const getMessages = async (req, res) => {
  const messages = await CoachMessage.find(chatFilter(req.user)).sort({ createdAt: 1 }).limit(200).lean();
  res.json(messages);

  // Housekeeping after answering: older messages and old rule-based ones go.
  CoachMessage.deleteMany({
    user: req.user._id,
    $or: [{ createdAt: { $lt: new Date(Date.now() - KEEP_DAYS * 86400000) } }, { source: "template" }],
  }).catch(() => {});
};

// POST /api/coach/messages  { content, day }
export const sendMessage = async (req, res) => {
  const timer = startTimer(res, "coach");
  const content = req.body.content?.trim();
  if (!content) throw httpError(400, "Message can't be empty.");
  if (content.length > 1000) throw httpError(400, "That's a long message. Keep it under 1000 characters.");
  const day = dayKeyFrom(req.body.day);

  const history = await CoachMessage.find(chatFilter(req.user), { role: 1, content: 1 })
    .sort({ createdAt: -1 })
    .limit(8)
    .lean();
  const answer = await timer.step("reply", coachReply(req.user, day, content, history.reverse()));

  const now = Date.now();
  const userMessage = new CoachMessage({ user: req.user._id, role: "user", content, source: answer.source, createdAt: new Date(now) });
  const reply = new CoachMessage({
    user: req.user._id,
    role: "assistant",
    content: answer.content,
    source: answer.source,
    proposal: answer.proposal ? { ...answer.proposal, day, state: "proposed" } : undefined,
    createdAt: new Date(now + 1),
  });
  await CoachMessage.insertMany([userMessage, reply]);
  // Only the newest suggestion can be applied.
  if (answer.proposal) {
    await CoachMessage.updateMany(
      { user: req.user._id, _id: { $ne: reply._id }, "proposal.state": "proposed" },
      { $set: { "proposal.state": "replaced" } },
    );
  }

  timer.done();
  res.status(201).json({ userMessage, reply });
};

// POST /api/coach/messages/:id/proposal  { action: "apply" | "ignore" }
export const answerProposal = async (req, res) => {
  const message = await CoachMessage.findOne({ _id: req.params.id, user: req.user._id });
  if (!message?.proposal) throw httpError(404, "Suggestion not found.");
  if (message.proposal.state !== "proposed") throw httpError(409, "That suggestion was already answered.");

  if (req.body.action === "apply") {
    await applyProposal(req.user._id, message.proposal);
    message.proposal.state = "applied";
  } else {
    message.proposal.state = "ignored";
  }
  message.markModified("proposal");
  await message.save();
  res.json({ message });
};

// POST /api/coach/new-chat -> start a fresh conversation (old one stays 7 days)
export const newChat = async (req, res) => {
  await User.updateOne({ _id: req.user._id }, { $set: { coachChatSince: new Date() } });
  res.json({ ok: true });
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
