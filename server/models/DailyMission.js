import mongoose from "mongoose";

const taskSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },

    // Why this task matters (shown under the task in the UI).
    reason: {
      type: String,
      default: "",
    },

    minutes: {
      type: Number,
      default: 30,
    },

    completed: {
      type: Boolean,
      default: false,
    },

    completedAt: {
      type: Date,
      default: null,
    },
  },
  {
    _id: true,
  },
);

// One mission per goal per day.
const dailyMissionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    goal: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Goal",
      required: true,
    },

    // Local calendar day of the user, as YYYY-MM-DD.
    day: {
      type: String,
      required: true,
    },

    phaseNumber: {
      type: Number,
      default: 1,
    },

    title: {
      type: String,
      default: "",
    },

    tasks: [taskSchema],

    estimatedTime: {
      type: Number,
      default: 2, // hours
    },

    completionPercentage: {
      type: Number,
      default: 0,
    },

    status: {
      type: String,
      enum: ["pending", "inProgress", "completed", "missed"],
      default: "pending",
    },

    aiGenerated: {
      type: Boolean,
      default: true,
    },

    // "openai" or "template" - which planner wrote this mission.
    source: {
      type: String,
      default: "template",
    },
  },
  {
    timestamps: true,
  },
);

dailyMissionSchema.index({ goal: 1, day: 1 }, { unique: true });

// Recalculate % and status from the tasks.
dailyMissionSchema.methods.syncStatus = function () {
  const total = this.tasks.length;
  const done = this.tasks.filter((t) => t.completed).length;

  this.completionPercentage = total ? Math.round((done / total) * 100) : 0;

  if (done === 0) this.status = "pending";
  else if (done === total) this.status = "completed";
  else this.status = "inProgress";
};

export default mongoose.model("DailyMission", dailyMissionSchema);
