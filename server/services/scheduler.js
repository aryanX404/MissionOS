// The 06:00 plan, when the server happens to be running then.
//
// The plan is normally made on the first open of the day (GET
// /missions/today). This job only gets it ready earlier: every hour at minute
// 0 it plans for users whose local time is 06:xx and who have no plan yet.
// For users in Asia/Kolkata that is exactly 06:00. ensureDailyPlan never
// makes a second plan for a day.

import cron from "node-cron";
import Goal from "../models/Goal.js";
import User from "../models/User.js";
import { ensureDailyPlan, PLAN_HOUR } from "./dailyPlanService.js";
import { dayKeyInZone, hourInZone } from "../utils/date.js";
import { backfillGoalProgress } from "./progressService.js";
import { refreshStaleRoadmaps } from "./missionService.js";

const runSweep = async () => {
  const userIds = await Goal.distinct("user", { status: "active" });
  const users = await User.find({ _id: { $in: userIds } }, { timezone: 1 });

  let plansMade = 0;
  for (const user of users) {
    if (hourInZone(user.timezone) !== PLAN_HOUR) continue;
    try {
      plansMade += await ensureDailyPlan(user._id, dayKeyInZone(user.timezone));
    } catch (error) {
      console.error(`Daily plan failed for user ${user._id}: ${error.message}`);
    }
  }

  if (plansMade) console.log(`Daily plan: created ${plansMade} goal plan(s).`);
};

export const startDailyPlanScheduler = () => {
  cron.schedule("0 * * * *", runSweep, { timezone: "Asia/Kolkata", name: "daily-plan" });
  setTimeout(async () => {
    try {
      // Goals saved before progress was task-based get their numbers once.
      const backfilled = await backfillGoalProgress();
      if (backfilled) console.log(`Goal progress: calculated for ${backfilled} goal(s).`);
      const refreshed = await refreshStaleRoadmaps();
      if (refreshed) console.log(`Roadmaps: ${refreshed} old template roadmap(s) given goal-specific phases.`);
    } catch (e) {
      console.error(`Startup maintenance failed: ${e.message}`);
    }
  }, 5000);
  console.log(`Daily plan: made on the first open of the day, or at ${String(PLAN_HOUR).padStart(2, "0")}:00 if the server is running.`);
};
