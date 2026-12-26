import mongoose from "mongoose";

// A day the user marked on the availability calendar.
//   key: "2026-12-22" for one day, or "w2" for every Tuesday (1 = Monday ... 7 = Sunday).
//   kind: what's happening; label: their own words for it (kind "other");
//   amount: the time they have that day.
// A one-day mark wins over a weekly one on the same day.
export const KINDS = ["event", "travel", "exam", "sick", "other"];
export const LABEL_MAX = 30;
export const AMOUNTS = ["none", "little", "half"];

const availabilitySchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    key: { type: String, required: true },
    kind: { type: String, enum: KINDS, required: true },
    label: { type: String, trim: true, maxlength: LABEL_MAX, default: "" },
    amount: { type: String, enum: AMOUNTS, required: true },
  },
  { timestamps: true },
);

availabilitySchema.index({ user: 1, key: 1 }, { unique: true });

export default mongoose.model("Availability", availabilitySchema);
