import { aiStatus } from "../ai/index.js";
import { runMidday, applyMidday, dismissMidday } from "../services/middayService.js";
import { dayKeyFrom } from "../utils/date.js";

// GET /api/ai/status -> { provider, label } ("Gemini" / "Offline planner")
export const getStatus = (req, res) => res.json(aiStatus());

// POST /api/ai/midday { day } -> the midday check-in card (null if off / not due)
export const midday = async (req, res) => res.json({ midday: await runMidday(req.user, dayKeyFrom(req.body.day)) });

// POST /api/ai/midday/apply { day }
export const middayApply = async (req, res) =>
  res.json({ midday: await applyMidday(req.user, dayKeyFrom(req.body.day)) });

// POST /api/ai/midday/dismiss { day }
export const middayDismiss = async (req, res) =>
  res.json({ midday: await dismissMidday(req.user, dayKeyFrom(req.body.day)) });
