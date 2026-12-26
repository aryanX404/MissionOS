import mongoose from "mongoose";

// One document per roadmap phase of a goal.
const roadmapSchema = new mongoose.Schema(
  {
    goal: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Goal",
      required: true,
    },

    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    phaseNumber: {
      type: Number,
      required: true,
    },

    title: {
      type: String,
      required: true,
      trim: true,
    },

    description: {
      type: String,
      default: "",
    },

    // Topics / outcomes this phase focuses on. Daily missions are built from these.
    focus: [{ type: String }],

    // Completed tasks needed to finish this phase (see services/progressService.js).
    targetTasks: {
      type: Number,
      default: null,
    },

    // Items of `focus` the AI counts as covered by finished tasks.
    itemsDone: [{ type: String }],

    // Items the user marked "Already know this". The plan skips them and the
    // phase needs fewer tasks (targetTasks shrinks from baseTargetTasks).
    itemsKnown: [{ type: String }],
    baseTargetTasks: { type: Number, default: null },

    // Focused hours this phase takes (from the AI roadmap, or estimated later).
    estimatedHours: { type: Number, default: null },

    // Flexible milestone length in weeks (usually 2-6), from the plan.
    estimatedWeeks: { type: Number, default: null },

    // What each of those weeks is for, in order (services/weekOutline.js).
    // Empty for older goals: the topics are spread over the weeks instead.
    weeks: [{ _id: false, focus: String, outcome: String }],

    // The user changed this milestone themselves.
    userEdited: { type: Boolean, default: false },

    durationDays: {
      type: Number,
      default: 14,
    },

    startDate: String, // day key, YYYY-MM-DD
    endDate: String,

    status: {
      type: String,
      enum: ["pending", "active", "completed"],
      default: "pending",
    },

    order: {
      type: Number,
      required: true,
    },
  },
  {
    timestamps: true,
  },
);

// Indexes for the queries the app runs (always filtered by user).
roadmapSchema.index({ goal: 1, phaseNumber: 1 });
roadmapSchema.index({ user: 1, phaseNumber: 1 });

export default mongoose.model("Roadmap", roadmapSchema);
