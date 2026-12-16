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
import pick from "../utils/pick.js";
import { httpError } from "../middlewares/errorMiddleware.js";


export const signup = async (req, res) => {
    try {
        const { name, email, password } = req.body;
        // Validation
        if (!name || !email || !password) {
            return res.status(400).json({
                message: "All fields are required."
            });
        }

        if (password.length < 6) {
            return res.status(400).json({
                message: "Password must be at least 6 characters."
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
// Settings endpoints. Express 5 passes errors from async handlers to the
// error middleware, so no try/catch is needed here.
// ---------------------------------------------------------------------------

// GET /api/auth/me
export const getMe = async (req, res) => {
    res.json({ user: req.user.toPublic() });
};

// PATCH /api/auth/profile  { name, focusAreas, currency, monthlyBudget, middayCheckIn }
export const updateProfile = async (req, res) => {
    const updates = pick(req.body, ["name", "focusAreas", "currency", "monthlyBudget", "middayCheckIn"]);
    if (updates.middayCheckIn !== undefined) updates.middayCheckIn = updates.middayCheckIn === true;

    if (updates.name !== undefined && !updates.name.trim()) {
        throw httpError(400, "Name can't be empty.");
    }
    if (updates.monthlyBudget !== undefined) {
        updates.monthlyBudget = Math.max(0, Number(updates.monthlyBudget) || 0);
    }

    req.user.set(updates);
    await req.user.save();

    res.json({ message: "Profile updated.", user: req.user.toPublic() });
};

// PATCH /api/auth/password  { currentPassword, newPassword }
export const changePassword = async (req, res) => {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
        throw httpError(400, "Both passwords are required.");
    }
    if (newPassword.length < 6) {
        throw httpError(400, "New password must be at least 6 characters.");
    }

    // req.user was loaded without the password, so fetch it again.
    const user = await User.findById(req.user._id);
    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) throw httpError(400, "Current password is incorrect.");

    user.password = await bcrypt.hash(newPassword, 10);
    await user.save();

    res.json({ message: "Password changed." });
};

// DELETE /api/auth/account  { password }  -> deletes the user and all their data
export const deleteAccount = async (req, res) => {
    const user = await User.findById(req.user._id);
    const isMatch = await bcrypt.compare(req.body.password || "", user.password);
    if (!isMatch) throw httpError(400, "Password is incorrect.");

    const owner = { user: user._id };
    await Promise.all([
        Goal.deleteMany(owner),
        Roadmap.deleteMany(owner),
        DailyMission.deleteMany(owner),
        Habit.deleteMany(owner),
        Transaction.deleteMany(owner),
        JournalEntry.deleteMany(owner),
        CoachMessage.deleteMany(owner),
    ]);
    await user.deleteOne();

    res.json({ message: "Account deleted." });
};
