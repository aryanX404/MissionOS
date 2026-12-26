import Goal from "../models/Goal.js";
import WeekLog from "../models/WeekLog.js";
import { getWeekLog, reviewWeekFor } from "../services/weekService.js";
import { weekGlance } from "../services/dayHistoryService.js";
import { checkRealityLater } from "../services/realityService.js";
import { addDays, dayKeyFrom, isDayKey } from "../utils/date.js";
import { weekStart } from "../services/habitStats.js";
import { httpError } from "../middlewares/errorMiddleware.js";

// GET /api/review/week?start=YYYY-MM-DD&day=   (no start: the latest review week)
export const getWeek = async (req, res) => {
  const day = dayKeyFrom(req.query.day);
  const start = isDayKey(req.query.start) ? weekStart(req.query.start) : reviewWeekFor(day).start;
  // A week is reviewed once it's over (on its Sunday at the earliest).
  // Until then only the numbers so far are sent.
  const notYet = addDays(start, 6) > day;
  const [log, week] = await Promise.all([
    notYet ? null : getWeekLog(req.user._id, start, day),
    weekGlance(req.user, start, day),
  ]);
  res.json({ start, log, week, ...(notYet && { notYet }) });
};

// POST /api/review/week/:start/suggestion  { action: "apply" | "ignore", day }
export const answerSuggestion = async (req, res) => {
  const log = await WeekLog.findOne({ user: req.user._id, weekStart: req.params.start });
  if (!log) throw httpError(404, "Review not found.");
  if (log.suggestion?.state !== "open") throw httpError(409, "That suggestion was already answered.");

  if (req.body.action === "apply") {
    const goal = await Goal.findOne({ _id: log.suggestion.goalId, user: req.user._id });
    if (!goal) throw httpError(404, "Goal not found.");
    goal.estimatedDailyHours = Math.min(16, Math.max(0.5, log.suggestion.hoursPerDay));
    await goal.save();
    checkRealityLater(goal, dayKeyFrom(req.body.day), { force: true });
    log.suggestion.state = "applied";
  } else {
    log.suggestion.state = "ignored";
  }
  await log.save();
  res.json({ log });
};
