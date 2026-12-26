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

    // Shown when the task is opened: 2-4 steps, how to know it's done, and
    // where to look (a search query or a well-known doc, never a made-up URL).
    steps: [{ type: String }],
    doneWhen: { type: String, default: "" },
    resource: { type: String, default: "" },

    // The user changed the title or minutes of an AI task.
    editedByUser: { type: Boolean, default: false },

    // Kept in step with `status` for older code (streaks, analytics).
    completed: {
      type: Boolean,
      default: false,
    },

    completedAt: {
      type: Date,
      default: null,
    },

    // What happened to the task: "todo" (not touched yet), "done" or "skipped".
    // A "todo" task on a past day counts as missed.
    status: {
      type: String,
      // "moved": put off to the next day by a change the user agreed to
      // (lighter day, coach, midday check-in, a day marked busy).
      enum: ["todo", "done", "skipped", "moved"],
      default: "todo",
    },

    statusAt: {
      type: Date,
      default: null,
    },

    // How many days in a row this task has been carried over unfinished,
    // and how many of those days it was skipped on purpose.
    carryCount: {
      type: Number,
      default: 0,
    },

    skipCount: {
      type: Number,
      default: 0,
    },

    // Internal (services/dayScore.js), never sent to the browser: how much the
    // task counts in the day's percentage (1-5) and how hard it is (1-3).
    weight: { type: Number, min: 1, max: 5, default: null },
    hard: { type: Number, min: 1, max: 3, default: null },

    addedByUser: {
      type: Boolean,
      default: false,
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

// One mission per goal per day: a second plan for the same day can't be saved.
dailyMissionSchema.index({ goal: 1, day: 1 }, { unique: true });
// Today page, history and the 7-day planner input: missions by user and day.
// (Not unique: a user has one mission per goal per day.)
dailyMissionSchema.index({ user: 1, day: 1 });
// Streak: days with any progress.
dailyMissionSchema.index({ user: 1, completionPercentage: 1, day: 1 });

// Status of a task, also for tasks saved before `status` existed.
export const taskStatus = (task) =>
  task.status && task.status !== "todo" ? task.status : task.completed ? "done" : "todo";

// Set a task's status and keep the old `completed` fields in step.
export const setTaskStatus = (task, status) => {
  task.status = status;
  task.statusAt = status === "todo" ? null : new Date();
  task.completed = status === "done";
  task.completedAt = status === "done" ? task.statusAt : null;
};

// Recalculate % and status from the tasks.
dailyMissionSchema.methods.syncStatus = function () {
  this.tasks.forEach((t) => {
    if (t.completed && t.status === "todo") t.status = "done";
  });

  const total = this.tasks.length;
  const done = this.tasks.filter((t) => t.completed).length;

  this.completionPercentage = total ? Math.round((done / total) * 100) : 0;

  if (done === 0) this.status = "pending";
  else if (done === total) this.status = "completed";
  else this.status = "inProgress";
};

// Recalculate completionPercentage and status inside MongoDB, in one round
// trip and without loading the mission. Used after a task changes.
dailyMissionSchema.statics.syncStats = function (missionId) {
  const total = { $size: "$tasks" };
  const done = {
    $size: {
      $filter: {
        input: "$tasks",
        cond: { $or: [{ $eq: ["$$this.status", "done"] }, { $eq: ["$$this.completed", true] }] },
      },
    },
  };
  return this.updateOne({ _id: missionId }, [
    {
      $set: {
        completionPercentage: {
          $cond: [{ $gt: [total, 0] }, { $round: [{ $multiply: [{ $divide: [done, total] }, 100] }, 0] }, 0],
        },
        status: {
          $switch: {
            branches: [
              { case: { $eq: [done, 0] }, then: "pending" },
              { case: { $eq: [done, total] }, then: "completed" },
            ],
            default: "inProgress",
          },
        },
      },
    },
  ], { updatePipeline: true });
};

export default mongoose.model("DailyMission", dailyMissionSchema);
