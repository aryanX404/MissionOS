import express from "express";
import {
    signup,
    login,
    completeSetup,
    getMe,
    updateProfile,
    changePassword,
    deleteAccount,
    authConfig,
    googleLogin,
    saveOnboarding,
} from "../controllers/authController.js";
import protect from "../middlewares/authMiddleware.js";

const router = express.Router();

router.post("/signup", signup);
router.post("/login", login);
router.get("/config", authConfig);
router.post("/google", googleLogin);
router.patch("/onboarding", protect, saveOnboarding);

router.patch("/complete-setup", protect, completeSetup);
router.get("/me", protect, getMe);
router.patch("/profile", protect, updateProfile);
router.patch("/password", protect, changePassword);
router.delete("/account", protect, deleteAccount);

export default router;
