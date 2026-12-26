import mongoose from "mongoose";

// One week (Monday to Sunday, the user's time zone) of one goal: the focus
// and 2-4 targets taken from the current milestone. Daily tasks serve it.
// status: proposed (waiting for Accept) | accepted | done | extended |
// lapsed (the week passed without being reviewed: it doesn't count)
const weekPlanSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    goal: { type: mongoose.Schema.Types.ObjectId, ref: "Goal", required: true },
    milestone: { type: mongoose.Schema.Types.ObjectId, ref: "Roadmap", default: null },
    weekStart: { type: String, required: true }, // Monday, YYYY-MM-DD
    focus: { type: String, required: true, trim: true, maxlength: 120 },
    targets: [{ type: String, trim: true, maxlength: 200 }],
    // Which targets the user ticked (indexes into targets).
    targetsDone: [{ type: Number }],
    status: { type: String, enum: ["proposed", "accepted", "done", "extended", "lapsed"], default: "proposed" },
    // How the week ended, in words ("All 3 targets", "Moved on with 2 of 3").
    result: { type: String, default: "" },
    source: { type: String, default: "ai" },
  },
  { timestamps: true },
);

weekPlanSchema.index({ goal: 1, weekStart: 1 }, { unique: true });
weekPlanSchema.index({ user: 1, weekStart: 1 });

export default mongoose.model("WeekPlan", weekPlanSchema);
