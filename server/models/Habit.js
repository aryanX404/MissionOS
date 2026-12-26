import mongoose from "mongoose";

const habitSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    name: {
      type: String,
      required: [true, "Habit name is required."],
      trim: true,
    },

    description: {
      type: String,
      default: "",
    },

    // How many days per week the user wants to do this habit (1-7).
    targetPerWeek: {
      type: Number,
      default: 7,
      min: 1,
      max: 7,
    },

    // When it's done: morning habits show above today's tasks, evening below.
    timeOfDay: {
      type: String,
      enum: ["morning", "evening", "any"],
      default: "any",
    },

    // Every day the habit was done, as YYYY-MM-DD strings.
    completions: [{ type: String }],

    archived: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  },
);

// Indexes for the queries the app runs (always filtered by user).
habitSchema.index({ user: 1, archived: 1 });

export default mongoose.model("Habit", habitSchema);
