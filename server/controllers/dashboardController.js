import { buildSnapshot } from "../services/snapshotService.js";
import { dayKeyFrom } from "../utils/date.js";

// GET /api/dashboard?day=YYYY-MM-DD  -> everything the dashboard shows, in one call
export const getDashboard = async (req, res) => {
  res.json(await buildSnapshot(req.user, dayKeyFrom(req.query.day)));
};
