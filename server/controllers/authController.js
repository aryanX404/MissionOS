import User from "../models/User.js";
import generateToken from "../utils/generateToken.js";
import bcrypt from "bcryptjs";
import Goal from "../models/Goal.js";
import Roadmap from "../models/Roadmap.js";
import DailyMission from "../models/DailyMission.js";
import Habit from "../models/Habit.js";
import Transaction from "../models/Transaction.js";
import JournalEntry from "../models/JournalEntry.js";
import CoachMessage from "../models/CoachMessage.js";
import WeekPlan from "../models/WeekPlan.js";
import WeekLog from "../models/WeekLog.js";
import PlanVersion from "../models/PlanVersion.js";
import GoalChatMessage from "../models/GoalChatMessage.js";
import Availability from "../models/Availability.js";
import ClassMark from "../models/ClassMark.js";
import ClassSlot from "../models/ClassSlot.js";
import CollegeProfile from "../models/CollegeProfile.js";
import Exam from "../models/Exam.js";
import PushSubscription from "../models/PushSubscription.js";
import Subject from "../models/Subject.js";
import DayPlan from "../models/DayPlan.js";
import DayNote from "../models/DayNote.js";
import pick from "../utils/pick.js";
import { httpError } from "../middlewares/errorMiddleware.js";
import { OAuth2Client } from "google-auth-library";
import { forgetAbout } from "../ai/aboutUser.js";

// Only a real OAuth Client ID ("….apps.googleusercontent.com") is used: it's
// sent to the browser, so anything else (e.g. a pasted client secret) is
// ignored rather than exposed.
const googleClientId = () => {
    const id = (process.env.GOOGLE_CLIENT_ID || "").trim();
    if (!id) return "";
    if (!id.endsWith(".apps.googleusercontent.com")) {
        if (!googleClientId.warned) {
            console.warn("[auth] GOOGLE_CLIENT_ID isn't a Google OAuth Client ID (should end in .apps.googleusercontent.com). Google sign-in is off.");
            googleClientId.warned = true;
        }
        return "";
    }
    return id;
};
let googleClient = null;
const google = () => (googleClient ||= new OAuth2Client(googleClientId()));


export const signup = async (req, res) => {
    try {
        const { name, email, password } = req.body;
        // Validation
        if (!name || !email || !password) {
            return res.status(400).json({
                message: "All fields are required."
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                message: "Password must be at least 8 characters."
            });
        }

        // Check existing user
        const existingUser = await User.findOne({ email: email.toLowerCase().trim() });
        if (existingUser) {
            return res.status(400).json({
                message: "User already exists."
            });
        }

        // Hash password
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        // Create user
        const user = await User.create({
            name,
            email,
            password: hashedPassword
        });

        // Generate JWT
        const token = generateToken(user._id);

        // Response
        res.status(201).json({
            message: "Account created successfully.",
            token,
            user: user.toPublic()
        });
    }

    catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
};

export const login = async (req, res) => {

    try {
        const { email, password } = req.body;
        if (!email || !password) {
            return res.status(400).json({
                message: "All fields are required."
            });
        }

        const user = await User.findOne({ email: email.toLowerCase().trim() });

        if (!user) {
            return res.status(400).json({
                message: "Invalid email or password."
            });
        }

        if (!user.password) {
            return res.status(400).json({
                message: "This account uses Google sign-in. Continue with Google, then set a password in Settings if you like."
            });
        }

        const isMatch = await bcrypt.compare(
            password,
            user.password
        );

        if (!isMatch) {
            return res.status(400).json({
                message: "Invalid email or password."
            });
        }
        const token = generateToken(user._id);

        res.status(200).json({
            message: "Login successful.",
            token,
            user: user.toPublic()
        });
    }

    catch(error){
        res.status(500).json({
            message:error.message
        });
    }
}

export const completeSetup = async (req, res) => {

    try {

        // The setup wizard can send the name and focus areas it collected.
        if (req.body?.name?.trim()) req.user.name = req.body.name.trim();
        if (Array.isArray(req.body?.focusAreas)) req.user.focusAreas = req.body.focusAreas;

        req.user.isSetupCompleted = true;

        await req.user.save();

        res.status(200).json({

            message: "Mission initialization completed.",

            user: req.user.toPublic()

        });

    }

    catch(error){

        res.status(500).json({

            message:error.message

        });

    }

}


// ---------------------------------------------------------------------------
// Google sign-in (Google Identity Services). The browser gets an ID token
// from Google's button; the server verifies it (signature, audience = our
// client id, expiry) and signs the user in, creating or linking the account
// by its verified email.
// ---------------------------------------------------------------------------

// GET /api/auth/config -> { googleClientId } (public; null when not set up)
export const authConfig = (req, res) => {
    res.json({ googleClientId: googleClientId() || null });
};

// POST /api/auth/google { credential } -> { token, user, isNew }
export const googleLogin = async (req, res) => {
    if (!googleClientId()) throw httpError(503, "Google sign-in isn't set up on this server.");
    const credential = String(req.body?.credential || "");
    if (!credential) throw httpError(400, "Missing Google credential.");

    let payload;
    try {
        const ticket = await google().verifyIdToken({ idToken: credential, audience: googleClientId() });
        payload = ticket.getPayload();
    } catch {
        throw httpError(401, "Google sign-in failed. Please try again.");
    }
    if (!payload?.sub || !payload.email || payload.email_verified !== true) {
        throw httpError(401, "Your Google account's email isn't verified.");
    }

    const email = payload.email.toLowerCase().trim();
    let user = await User.findOne({ googleId: payload.sub });
    let isNew = false;
    if (!user) {
        user = await User.findOne({ email });
        if (user) {
            // Same verified email: link Google to the existing account.
            user.googleId = payload.sub;
            await user.save();
        } else {
            user = await User.create({
                name: (payload.name || email.split("@")[0]).slice(0, 80),
                email,
                googleId: payload.sub,
            });
            isNew = true;
        }
    }

    res.status(isNew ? 201 : 200).json({ token: generateToken(user._id), user: user.toPublic(), isNew });
};

// ---------------------------------------------------------------------------
// Onboarding profile (3 screens) and Settings
// ---------------------------------------------------------------------------

const ROLES = ["student", "professional", "both", "other"];
const TIMES = ["morning", "afternoon", "evening", "night"];
const CALL_ME = ["boss", "champ", "captain", "king", "queen", "name"];
const MINUTES = [15, 30, 60, 120, 180];
const short = (v) => (typeof v === "string" ? v.trim().slice(0, 60) : "");

// Keep only known fields, in the shapes the chips send.
const cleanProfile = (input = {}) => {
    const out = {};
    if ("role" in input) out.role = ROLES.includes(input.role) ? input.role : null;
    if ("studyLevel" in input) out.studyLevel = short(input.studyLevel);
    if ("field" in input) out.field = short(input.field);
    if ("experience" in input) out.experience = short(input.experience);
    if ("weekdayMinutes" in input) out.weekdayMinutes = MINUTES.includes(Number(input.weekdayMinutes)) ? Number(input.weekdayMinutes) : null;
    if ("weekendMinutes" in input) out.weekendMinutes = MINUTES.includes(Number(input.weekendMinutes)) ? Number(input.weekendMinutes) : null;
    if ("bestTime" in input) out.bestTime = TIMES.includes(input.bestTime) ? input.bestTime : null;
    if ("callMe" in input) out.callMe = CALL_ME.includes(input.callMe) ? input.callMe : "boss";
    return out;
};

const cleanFocus = (list) =>
    Array.isArray(list) ? [...new Set(list.map(short).filter(Boolean))].slice(0, 8) : undefined;

const setProfile = (user, profile) => {
    const clean = cleanProfile(profile);
    Object.entries(clean).forEach(([k, v]) => user.set(`profile.${k}`, v));
};

// PATCH /api/auth/onboarding { profile, focusAreas, done }
export const saveOnboarding = async (req, res) => {
    if (req.body?.profile) setProfile(req.user, req.body.profile);
    const focus = cleanFocus(req.body?.focusAreas);
    if (focus) req.user.focusAreas = focus;
    if (req.body?.done) req.user.isSetupCompleted = true;
    await req.user.save();
    forgetAbout(req.user._id);
    res.json({ user: req.user.toPublic() });
};

// ---------------------------------------------------------------------------
// Settings endpoints. Express 5 passes errors from async handlers to the
// error middleware, so no try/catch is needed here.
// ---------------------------------------------------------------------------

// GET /api/auth/me
export const getMe = async (req, res) => {
    res.json({ user: req.user.toPublic() });
};

// PATCH /api/auth/profile  { name, focusAreas, currency, monthlyBudget, middayCheckIn,
//                               notifications: { plan, nudge } }
export const updateProfile = async (req, res) => {
    const updates = pick(req.body, ["name", "focusAreas", "currency", "monthlyBudget", "middayCheckIn"]);
    if (updates.focusAreas !== undefined) updates.focusAreas = cleanFocus(updates.focusAreas) || [];
    if (req.body.profile) setProfile(req.user, req.body.profile);
    if (updates.middayCheckIn !== undefined) updates.middayCheckIn = updates.middayCheckIn === true;

    ["plan", "nudge"].forEach((key) => {
        const value = req.body.notifications?.[key];
        if (typeof value === "boolean") updates[`notifications.${key}`] = value;
    });

    if (updates.name !== undefined && !updates.name.trim()) {
        throw httpError(400, "Name can't be empty.");
    }
    if (updates.monthlyBudget !== undefined) {
        updates.monthlyBudget = Math.max(0, Number(updates.monthlyBudget) || 0);
    }

    req.user.set(updates);
    await req.user.save();
    forgetAbout(req.user._id);

    res.json({ message: "Profile updated.", user: req.user.toPublic() });
};

// PATCH /api/auth/password  { currentPassword, newPassword }
export const changePassword = async (req, res) => {
    const { currentPassword, newPassword } = req.body;

    if (!newPassword || newPassword.length < 8) {
        throw httpError(400, "New password must be at least 8 characters.");
    }

    // req.user was loaded without the password, so fetch it again.
    const user = await User.findById(req.user._id);
    // Google accounts without a password can set one without a current one.
    if (user.password) {
        if (!currentPassword) throw httpError(400, "Enter your current password.");
        const isMatch = await bcrypt.compare(currentPassword, user.password);
        if (!isMatch) throw httpError(400, "Current password is incorrect.");
    }

    user.password = await bcrypt.hash(newPassword, 10);
    await user.save();

    res.json({ message: "Password changed." });
};

// DELETE /api/auth/account  { password }  -> deletes the user and all their data
export const deleteAccount = async (req, res) => {
    const user = await User.findById(req.user._id);
    if (user.password) {
        const isMatch = await bcrypt.compare(req.body.password || "", user.password);
        if (!isMatch) throw httpError(400, "Password is incorrect.");
    } else if ((req.body.email || "").toLowerCase().trim() !== user.email) {
        // Google accounts confirm with their email instead.
        throw httpError(400, "Type your email to confirm.");
    }

    const owner = { user: user._id };
    await Promise.all([
        Goal.deleteMany(owner),
        Roadmap.deleteMany(owner),
        DailyMission.deleteMany(owner),
        Habit.deleteMany(owner),
        Transaction.deleteMany(owner),
        JournalEntry.deleteMany(owner),
        CoachMessage.deleteMany(owner),
        WeekPlan.deleteMany(owner),
        WeekLog.deleteMany(owner),
        PlanVersion.deleteMany(owner),
        GoalChatMessage.deleteMany(owner),
        Availability.deleteMany(owner),
        DayPlan.deleteMany(owner),
        DayNote.deleteMany(owner),
        CollegeProfile.deleteMany(owner),
        Subject.deleteMany(owner),
        ClassSlot.deleteMany(owner),
        ClassMark.deleteMany(owner),
        Exam.deleteMany(owner),
        PushSubscription.deleteMany(owner),
    ]);
    await user.deleteOne();

    res.json({ message: "Account deleted." });
};
