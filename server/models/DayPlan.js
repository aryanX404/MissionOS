import mongoose from "mongoose";

// The day as a whole (the tasks live in DailyMission, one per goal):
// the planner's message for the day and the optional midday check-in.
const dayPlanSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    day: { type: String, required: true },
    message: { type: String, default: "" },
    source: { type: String, default: "offline" }, // gemini | offline
    // The 05:00 job (services/scheduler.js). claimedAt: a run is working on it;
    // doneAt: planned and, if wanted, notified. seenAt: the user opened Today
    // first, so there's nothing to announce. draft: the AI's notification.
    morning: {
      claimedAt: Date,
      doneAt: Date,
      seenAt: Date,
      draft: { title: String, body: String },
      line: String, // the title without the name, so it isn't reused soon
      title: String,
      body: String,
    },
    // The evening check for skipped days: title is set only when it was sent.
    nudge: {
      claimedAt: Date,
      doneAt: Date,
      line: String,
      title: String,
      body: String,
    },
    // A rest day keeps the streak (at most one per week).
    rest: { type: Boolean, default: false },
    // "Light day": half | quarter (just 15 minutes) | rest, and the planned
    // minutes it dropped. The rest of the week makes them up a little each
    // day (makeUp = minutes added to this day for earlier light days).
    light: {
      mode: { type: String, enum: ["half", "quarter", "rest", null], default: null },
      dropped: { type: Number, default: 0 },
    },
    makeUp: { type: Number, default: 0 },
    midday: {
      message: String,
      changes: [
        {
          _id: false,
          goalId: String,
          moveToTomorrow: [String],
          add: [{ _id: false, title: String, minutes: Number, why: String }],
        },
      ],
      // shown | applied | dismissed
      state: String,
      source: String,
      at: Date,
    },
  },
  { timestamps: true },
);

dayPlanSchema.index({ user: 1, day: 1 }, { unique: true });

export default mongoose.model("DayPlan", dayPlanSchema);
