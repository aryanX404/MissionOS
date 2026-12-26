import mongoose from "mongoose";

// The longest degrees (dual degree, B.Arch) have ten.
export const MAX_SEMESTERS = 10;
const SEMESTER_RANGE = `Semester must be 1 to ${MAX_SEMESTERS}.`;

// One per student: the semester they're in and the attendance they aim for.
// Subjects and classes belong to a semester, so moving on to the next one
// starts fresh and going back shows the old one again.
const collegeProfileSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    semester: {
      type: Number,
      required: [true, "Pick your semester."],
      min: [1, SEMESTER_RANGE],
      max: [MAX_SEMESTERS, SEMESTER_RANGE],
      validate: { validator: Number.isInteger, message: SEMESTER_RANGE },
    },
    // Short name, shown on the student card: "IIITDM Jabalpur".
    college: { type: String, default: "", trim: true, maxlength: [40, "Use a shorter college name, up to 40 characters."] },
    // "B.Tech" and "Mechanical": picked from a list in the client, or typed.
    degree: { type: String, default: "", trim: true, maxlength: [24, "Use a shorter degree name, up to 24 characters."] },
    branch: { type: String, default: "", trim: true, maxlength: [32, "Use a shorter branch name, up to 32 characters."] },
    // Attendance percentage to stay above (most colleges ask for 75).
    target: { type: Number, default: 75, min: 50, max: 95 },
    // When each semester starts and ends ("YYYY-MM-DD"). Classes, reminders and
    // attendance only count between these days; without them, always.
    terms: [
      {
        _id: false,
        semester: { type: Number, required: true, min: 1, max: MAX_SEMESTERS },
        start: { type: String, required: true },
        end: { type: String, required: true },
      },
    ],
  },
  { timestamps: true },
);

// The dates of the current semester: { start, end }, empty when not set.
export const termOf = (profile) => {
  const term = profile.terms?.find((t) => t.semester === profile.semester);
  return { start: term?.start || "", end: term?.end || "" };
};

export const isInTerm = ({ start, end }, day) => (!start || day >= start) && (!end || day <= end);

export default mongoose.model("CollegeProfile", collegeProfileSchema);
