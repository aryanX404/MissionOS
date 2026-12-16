import mongoose from "mongoose";
import { forgetUser } from "../utils/userCache.js";

const userSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true,
        },

        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true,
        },

        password: {
            type: String,
            required: true,
        },

        isSetupCompleted: {
            type: Boolean,
            default: false,
        },

        // Chosen in the setup wizard; also editable in Settings.
        focusAreas: [{ type: String }],

        // IANA time zone, e.g. "Asia/Kolkata". The daily plan is made at
        // 06:00 in this zone. Updated from the browser on each visit.
        timezone: {
            type: String,
            default: "Asia/Kolkata",
        },

        // Optional midday check-in: after 13:00 the AI may suggest a lighter
        // afternoon. Off by default; changes apply only when the user agrees.
        middayCheckIn: {
            type: Boolean,
            default: false,
        },

        // Finance preferences
        currency: {
            type: String,
            default: "INR",
        },

        monthlyBudget: {
            type: Number,
            default: 0,
        },
    },
    {
        timestamps: true,
    }
);

// Never send the password hash to the client.
// Any change to a user drops it from the auth cache (utils/userCache.js).
userSchema.post("save", (doc) => forgetUser(doc._id));
userSchema.post(["updateOne", "findOneAndUpdate", "deleteOne", "findOneAndDelete"], function () {
  forgetUser(this.getQuery()?._id);
});
userSchema.post("deleteOne", { document: true, query: false }, (doc) => forgetUser(doc._id));

userSchema.methods.toPublic = function () {
    return {
        id: this._id,
        name: this.name,
        email: this.email,
        isSetupCompleted: this.isSetupCompleted,
        focusAreas: this.focusAreas,
        currency: this.currency,
        monthlyBudget: this.monthlyBudget,
        timezone: this.timezone,
        middayCheckIn: this.middayCheckIn,
        createdAt: this.createdAt,
    };
};

const User = mongoose.model("User", userSchema);

export default User;
