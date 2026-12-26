import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import connectDB from "./config/db.js";
import authRoutes from "./routes/authRoutes.js";
import goalRoutes from "./routes/goalRoutes.js";
import missionRoutes from "./routes/missionRoutes.js";
import habitRoutes from "./routes/habitRoutes.js";
import financeRoutes from "./routes/financeRoutes.js";
import journalRoutes from "./routes/journalRoutes.js";
import aiRoutes from "./routes/aiRoutes.js";
import weekRoutes from "./routes/weekRoutes.js";
import coachRoutes from "./routes/coachRoutes.js";
import dashboardRoutes from "./routes/dashboardRoutes.js";
import availabilityRoutes from "./routes/availabilityRoutes.js";
import collegeRoutes from "./routes/collegeRoutes.js";
import dayRoutes from "./routes/dayRoutes.js";
import cronRoutes from "./routes/cronRoutes.js";
import { notFound, errorHandler } from "./middlewares/errorMiddleware.js";
import { aiStatus } from "./ai/index.js";
import { startDailyPlanScheduler } from "./services/scheduler.js";
import { startClassReminders } from "./services/classReminders.js";

dotenv.config();
connectDB();

const app = express();

// CLIENT_URL can list allowed frontends, comma-separated.
// If it isn't set, any origin is allowed (handy in development).
const allowedOrigins = process.env.CLIENT_URL?.split(",").map((url) => url.trim());
app.use(cors(allowedOrigins ? { origin: allowedOrigins } : {}));

app.use(express.json());

app.use("/api/auth", authRoutes);
app.use("/api/goals", goalRoutes);
app.use("/api/missions", missionRoutes);
app.use("/api/habits", habitRoutes);
app.use("/api/finance", financeRoutes);
app.use("/api/journal", journalRoutes);
app.use("/api/coach", coachRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/review", weekRoutes);
app.use("/api/availability", availabilityRoutes);
app.use("/api/college", collegeRoutes);
app.use("/api/days", dayRoutes);
app.use("/api/cron", cronRoutes);
app.use("/api", dashboardRoutes);

app.get("/", (req, res) => {
    res.send("MissionOS Backend Running...");
});

// These two must come after all routes.
app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

// Vercel imports the app and calls it per request; its timed jobs come through
// routes/cronRoutes.js instead.
if (!process.env.VERCEL) app.listen(PORT, () => {
    const ai = aiStatus();
    console.log(`Server running on port ${PORT}`);
    console.log(`AI: ${ai.label}${ai.provider === "offline" ? " (set AI_PROVIDER and its API key in server/.env)" : ` (models: plan ${ai.models.plan}, daily ${ai.models.daily}, chat ${ai.models.chat})`}`);
    startDailyPlanScheduler();
    startClassReminders();
});

export default app;
