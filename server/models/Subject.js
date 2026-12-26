import mongoose from "mongoose";
import { MAX_SEMESTERS } from "./CollegeProfile.js";

// Expected grades, best first. The client turns them into points for the SPI.
export const GRADES = ["O", "A+", "A", "B+", "B", "C+", "C", "D+", "D"];

const subjectSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    semester: { type: Number, required: true, min: 1, max: MAX_SEMESTERS },
    name: { type: String, required: [true, "Subject name is required."], trim: true, maxlength: 80 },
    instructor: { type: String, default: "", trim: true, maxlength: 80 },
    credits: { type: Number, default: 3, min: [0, "Credits can't be negative."], max: [20, "Credits can't be over 20."] },
    type: { type: String, enum: ["core", "elective"], default: "core" },
    grade: { type: String, enum: ["", ...GRADES], default: "" }, // "" = not picked yet
    // Index into the client's subject colours (0-7), given when it's made.
    color: { type: Number, default: 0 },
  },
  { timestamps: true },
);

subjectSchema.index({ user: 1, semester: 1 });

export default mongoose.model("Subject", subjectSchema);
