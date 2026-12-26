import mongoose from "mongoose";

// One message in a goal's review chat. An assistant message may carry a
// proposal: the plan it would make, shown as a diff. Nothing changes until
// the user taps Apply. state: proposed | applied | ignored
const goalChatMessageSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    goal: { type: mongoose.Schema.Types.ObjectId, ref: "Goal", required: true },
    role: { type: String, enum: ["user", "assistant"], required: true },
    content: { type: String, required: true },
    source: { type: String, default: "ai" },

    proposal: {
      type: {
        summary: String,
        // The whole milestone list after the change (same shape as the editor).
        milestones: [
          {
            _id: false,
            milestoneId: String,
            key: String,
            title: String,
            description: String,
            items: [String],
            estimatedWeeks: Number,
            weeks: [{ _id: false, focus: String, outcome: String }],
            userEdited: Boolean,
          },
        ],
        deadline: String,
        hoursPerDay: Number,
        // What changes, in words: [{ type, title, detail }]
        changes: [{ _id: false, type: { type: String }, title: String, detail: String }],
        // The plan it was made from: locked plans check planVersion on Apply.
        planStatus: String,
        baseVersion: Number,
        state: String,
        appliedVersion: Number,
      },
      default: undefined,
    },
  },
  { timestamps: true },
);

goalChatMessageSchema.index({ goal: 1, _id: -1 });

export default mongoose.model("GoalChatMessage", goalChatMessageSchema);
