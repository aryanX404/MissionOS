import mongoose from "mongoose";
import { TIME } from "./ClassSlot.js";

// One exam of one subject. Only the date is needed: colleges often announce
// the time and room later.
export const EXAM_KINDS = ["quiz1", "quiz2", "midsem", "endsem"];

const examSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    semester: { type: Number, required: true },
    subject: { type: mongoose.Schema.Types.ObjectId, ref: "Subject", required: true },
    kind: { type: String, enum: EXAM_KINDS, required: true },
    day: { type: String, required: true }, // "YYYY-MM-DD"
    time: { type: String, default: "", validate: { validator: (v) => !v || TIME.test(v), message: "Check the exam time." } },
    room: { type: String, default: "", trim: true, maxlength: 60 },
  },
  { timestamps: true },
);

// A subject has each exam once.
examSchema.index({ user: 1, subject: 1, kind: 1 }, { unique: true });

export default mongoose.model("Exam", examSchema);
