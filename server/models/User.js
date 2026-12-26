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

        // Empty for accounts made with Google (they can set one in Settings).
        password: {
            type: String,
            default: "",
        },

        // Google account id (the ID token's "sub"), once linked.
        googleId: {
            type: String,
            default: undefined,
        },

        // From the 3 onboarding screens; shown and editable in Settings and
        // sent to the AI as background ("a student, free 1h on weekdays").
        profile: {
            role: { type: String, enum: ["student", "professional", "both", "other", null], default: null },
            studyLevel: { type: String, default: "" },
            field: { type: String, default: "" },
            experience: { type: String, default: "" },
            weekdayMinutes: { type: Number, default: null },
            weekendMinutes: { type: Number, default: null },
            // What notifications call them: "Boss Aryan".
            callMe: { type: String, enum: ["boss", "champ", "captain", "king", "queen", "name"], default: "boss" },
            bestTime: { type: String, enum: ["morning", "afternoon", "evening", "night", null], default: null },
        },

        isSetupCompleted: {
            type: Boolean,
            default: false,
        },

        // Chosen in the setup wizard; also editable in Settings.
        focusAreas: [{ type: String }],

        // "New chat" in the coach: messages before this aren't shown or sent.
        coachChatSince: {
            type: Date,
            default: null,
        },

        // IANA time zone, e.g. "Asia/Kolkata". The daily plan is made at
        // 05:00 in this zone. Updated from the browser on each visit.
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

        // Which notifications they want (each device opts in separately).
        notifications: {
            plan: { type: Boolean, default: true },
            nudge: { type: Boolean, default: true },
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

userSchema.index({ googleId: 1 }, { unique: true, sparse: true });

userSchema.methods.toPublic = function () {
    return {
        id: this._id,
        name: this.name,
        email: this.email,
        isSetupCompleted: this.isSetupCompleted,
        focusAreas: this.focusAreas,
        profile: this.profile?.toObject ? this.profile.toObject() : this.profile,
        hasPassword: Boolean(this.password) || Boolean(this.$locals?.hasPassword),
        googleLinked: Boolean(this.googleId),
        currency: this.currency,
        monthlyBudget: this.monthlyBudget,
        timezone: this.timezone,
        middayCheckIn: this.middayCheckIn,
        notifications: { plan: this.notifications?.plan !== false, nudge: this.notifications?.nudge !== false },
        createdAt: this.createdAt,
    };
};

const User = mongoose.model("User", userSchema);

export default User;
