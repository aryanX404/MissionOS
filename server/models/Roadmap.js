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

export default mongoose.model("Roadmap", roadmapSchema);
