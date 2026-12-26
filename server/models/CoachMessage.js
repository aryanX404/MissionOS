import mongoose from "mongoose";

const coachMessageSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    role: {
      type: String,
      enum: ["user", "assistant"],
      required: true,
    },

    content: {
      type: String,
      required: true,
    },

    source: {
      type: String,
      default: "template",
    },

    // Changes to the day's plan the coach suggests. Nothing changes until
    // the user taps Apply. state: proposed | applied | ignored
    proposal: {
      type: {
        day: String,
        summary: String,
        keepTaskIds: [String],
        moveToTomorrow: [String],
        add: [{ _id: false, goalId: String, title: String, minutes: Number }],
        state: String,
      },
      default: undefined,
    },
  },
  {
    timestamps: true,
  },
);

// Indexes for the queries the app runs (always filtered by user).
coachMessageSchema.index({ user: 1, createdAt: 1 });

export default mongoose.model("CoachMessage", coachMessageSchema);
