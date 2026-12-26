import mongoose from "mongoose";

// What happened in one class on one day. "cancelled" (no class) doesn't count
// towards attendance, and neither does a class that was never marked.
// The time and room are copied in, so past days still read right after the
// timetable changes.
export const MARKS = ["present", "absent", "cancelled"];

const classMarkSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    semester: { type: Number, required: true },
    subject: { type: mongoose.Schema.Types.ObjectId, ref: "Subject", required: true },
    slot: { type: mongoose.Schema.Types.ObjectId, ref: "ClassSlot", required: true },
    day: { type: String, required: true },
    status: { type: String, enum: MARKS, required: true },
    start: { type: String, default: "" },
    end: { type: String, default: "" },
    room: { type: String, default: "" },
  },
  { timestamps: true },
);

classMarkSchema.index({ user: 1, slot: 1, day: 1 }, { unique: true });
classMarkSchema.index({ user: 1, semester: 1, day: 1 });

export default mongoose.model("ClassMark", classMarkSchema);
