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

// When a goal has milestones, its progress is calculated from them.
// Without milestones, progress is whatever the user sets manually.
goalSchema.methods.syncProgress = function () {
  if (this.milestones.length > 0) {
    const done = this.milestones.filter((m) => m.completed).length;
    this.progress = Math.round((done / this.milestones.length) * 100);
  }

  // Keep the old `completed` flag in step with `status`.
  this.completed = this.status === "completed";
};

export default mongoose.model("Goal", goalSchema);
