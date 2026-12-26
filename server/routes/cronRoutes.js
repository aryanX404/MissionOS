// GET /api/cron/tick, called every minute by an outside timer.
//
// Vercel only runs code while it answers a request, so node-cron can't work
// there. This does the same jobs: class reminders, the 05:00 plans and the
// evening nudges (each knows if it's due). Needs "Authorization: Bearer <CRON_SECRET>".
import crypto from "node:crypto";
import express from "express";
import { httpError } from "../middlewares/errorMiddleware.js";
import { sendClassReminders } from "../services/classReminders.js";
import { runTimedPlans } from "../services/scheduler.js";
import { inBackground } from "../utils/background.js";

const router = express.Router();
const hash = (text) => crypto.createHash("sha256").update(text).digest();

router.get("/tick", async (req, res) => {
  const secret = process.env.CRON_SECRET;
  const given = req.headers.authorization || "";
  if (!secret || !crypto.timingSafeEqual(hash(given), hash(`Bearer ${secret}`))) {
    throw httpError(401, "Not authorized.");
  }

  // Plans can take longer than the timer waits, so they go on after the answer.
  inBackground(runTimedPlans, (error) => console.error(`Daily plans: ${error.message}`));

  res.json({ reminders: await sendClassReminders(), plans: true });
});

export default router;
