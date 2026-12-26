import mongoose from "mongoose";

// One weekly review per user and week (weekStart = that Monday).
const weekLogSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    weekStart: { type: String, required: true },
    weekEnd: { type: String, required: true },
    goals: [{ _id: false, goalId: String, title: String, planned: Number, done: Number, minutesDone: Number }],
    habits: [{ _id: false, habitId: String, name: String, done: Number, target: Number }],
    mostSkipped: { type: { kind: String, count: Number, example: String }, default: undefined },
    summary: [String],
    suggestion: {
      text: String,
      goalId: String,
      hoursPerDay: Number,
      state: { type: String, default: "open" }, // open | applied | ignored
    },
    source: { type: String, default: "offline" },
  },
  { timestamps: true },
);

weekLogSchema.index({ user: 1, weekStart: 1 }, { unique: true });

export default mongoose.model("WeekLog", weekLogSchema);
