import mongoose from "mongoose";

// One line per day: the answer to "How did today go?". The question is gone;
// notes written before that are kept.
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
