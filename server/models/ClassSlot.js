import mongoose from "mongoose";

// One class in the weekly timetable, e.g. every Monday 10:00-11:00 in LH-2.
//   day: 1 = Monday ... 7 = Sunday; start / end: "HH:MM" (24 h, local time).
export const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

const classSlotSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    semester: { type: Number, required: true },
    subject: { type: mongoose.Schema.Types.ObjectId, ref: "Subject", required: true },
    day: { type: Number, required: true, min: 1, max: 7 },
    start: { type: String, required: true, match: TIME },
    end: { type: String, required: true, match: TIME },
    room: { type: String, default: "", trim: true, maxlength: 60 },
    // The last day ("YYYY-MM-DD") a reminder went out, so it's sent once.
    remindedOn: { type: String, default: "" },
  },
  { timestamps: true },
);

classSlotSchema.index({ user: 1, semester: 1, day: 1, start: 1 });

export default mongoose.model("ClassSlot", classSlotSchema);
