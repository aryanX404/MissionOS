import mongoose from "mongoose";

const journalEntrySchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    day: {
      type: String,
      required: true,
    },

    title: {
      type: String,
      default: "",
      trim: true,
    },

    content: {
      type: String,
      required: [true, "Write something first."],
    },

    // 1 = rough day ... 5 = great day
    mood: {
      type: Number,
      min: 1,
      max: 5,
      default: 3,
    },

    tags: [{ type: String, trim: true }],
  },
  {
    timestamps: true,
  },
);

// Indexes for the queries the app runs (always filtered by user).
journalEntrySchema.index({ user: 1, day: -1 });

export default mongoose.model("JournalEntry", journalEntrySchema);
