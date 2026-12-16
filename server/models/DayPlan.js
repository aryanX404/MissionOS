import mongoose from "mongoose";

// The day as a whole (the tasks live in DailyMission, one per goal):
// the planner's message for the day and the optional midday check-in.
const dayPlanSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    day: { type: String, required: true },
    message: { type: String, default: "" },
    source: { type: String, default: "offline" }, // gemini | offline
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
