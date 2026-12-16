import mongoose from "mongoose";

// One line per day: the answer to "How did today go?" on the end-of-day card.
// The daily planner reads the last few notes.
const dayNoteSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    day: { type: String, required: true }, // YYYY-MM-DD
    note: { type: String, trim: true, maxlength: 280, default: "" },
  },
  { timestamps: true },
);

dayNoteSchema.index({ user: 1, day: 1 }, { unique: true });

export default mongoose.model("DayNote", dayNoteSchema);
