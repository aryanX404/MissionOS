import mongoose from "mongoose";

export const GOAL_CATEGORIES = [
  "longTerm",
  "academics",
  "career",
  "projects",
  "sports",
  "health",
  "personal",
];

const milestoneSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  dueDate: { type: Date, default: null },
  completed: { type: Boolean, default: false },
  completedAt: { type: Date, default: null },
});

const noteSchema = new mongoose.Schema(
  {
    content: { type: String, required: true, trim: true },
  },
  { timestamps: true },
);

const goalSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    title: {
      type: String,
      required: [true, "Title is required."],
      trim: true,
    },

    description: {
      type: String,
      default: "",
    },

    category: {
      type: String,
      required: true,
      enum: GOAL_CATEGORIES,
    },

    priority: {
      type: String,
      enum: ["Low", "Medium", "High"],
      default: "Medium",
    },

    deadline: Date,

    progress: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },

    status: {
      type: String,
      enum: ["active", "paused", "completed", "archived"],
      default: "active",
    },

    roadmapGenerated: {
      type: Boolean,
      default: false,
    },

    currentPhase: {
      type: Number,
      default: 1,
    },

    // Tasks completed for this goal, all days together. Goal progress and the
    // current phase come from this (services/progressService.js).
    tasksDone: {
      type: Number,
      default: null,
    },

    // The AI's running summary of the journey so far (at most 300 words),
    // sent back to it with every plan so it remembers what happened.
    journeySummary: {
      type: String,
      default: "",
    },

    estimatedDailyHours: {
      type: Number,
      default: 2,
      min: 0.5,
      max: 16,
    },

    lastAIGeneratedAt: {
      type: Date,
      default: null,
    },

    completed: {
      type: Boolean,
      default: false,
    },

    milestones: [milestoneSchema],

    notes: [noteSchema],
  },
  {
    timestamps: true,
  },
);

// Progress comes from completed tasks (services/progressService.js), not from
// milestones. This only keeps the old `completed` flag in step with `status`.
goalSchema.methods.syncProgress = function () {
  this.completed = this.status === "completed";
};

// Indexes for the queries the app runs (always filtered by user).
goalSchema.index({ user: 1, status: 1 });
goalSchema.index({ user: 1, createdAt: -1 });

export default mongoose.model("Goal", goalSchema);
