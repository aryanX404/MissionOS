import mongoose from "mongoose";

// A snapshot of a goal's plan (milestones + this week) each time it changes,
// for undo and "Plan history". Restoring a version makes a new version.
const snapshotMilestone = new mongoose.Schema(
  {
    milestoneId: { type: mongoose.Schema.Types.ObjectId, default: null },
    title: String,
    description: String,
    items: [String],
    itemsKnown: [String],
    estimatedWeeks: Number,
    weeks: [{ _id: false, focus: String, outcome: String }],
    status: String,
    startDate: String,
    endDate: String,
    userEdited: Boolean,
  },
  { _id: false },
);

const planVersionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    goal: { type: mongoose.Schema.Types.ObjectId, ref: "Goal", required: true },
    version: { type: Number, required: true },
    // "Locked the plan", "Adjusted the plan", "Restored version 2", ...
    reason: { type: String, default: "" },
    // What changed from the version before, in words ("Added: STL", ...).
    changes: [{ type: String }],
    milestones: [snapshotMilestone],
    week: { focus: String, targets: [String], weekStart: String },
    deadline: String,
    hoursPerDay: Number,
  },
  { timestamps: true },
);

planVersionSchema.index({ goal: 1, version: -1 }, { unique: true });

export default mongoose.model("PlanVersion", planVersionSchema);
