import { clampSpan, dayDetail, daysOverview } from "../services/dayHistoryService.js";
import { httpError } from "../middlewares/errorMiddleware.js";
import { isDayKey } from "../utils/date.js";

// GET /api/days?from=YYYY-MM-DD&to=YYYY-MM-DD
export const getDays = async (req, res) => {
  const { from, to } = req.query;
  if (!isDayKey(from) || !isDayKey(to) || to < from) throw httpError(400, "Choose a from and a to date.");
  res.json(await daysOverview(req.user, from, clampSpan(from, to)));
};

// GET /api/days/:day
export const getDay = async (req, res) => {
  if (!isDayKey(req.params.day)) throw httpError(400, "That isn't a date.");
  res.json(await dayDetail(req.user, req.params.day));
};
