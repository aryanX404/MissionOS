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
import coachRoutes from "./routes/coachRoutes.js";
import dashboardRoutes from "./routes/dashboardRoutes.js";
import { notFound, errorHandler } from "./middlewares/errorMiddleware.js";
import { aiStatus } from "./ai/index.js";
import { startDailyPlanScheduler } from "./services/scheduler.js";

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
app.use("/api", dashboardRoutes);

app.get("/", (req, res) => {
    res.send("MissionOS Backend Running...");
});

// These two must come after all routes.
app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    const ai = aiStatus();
    console.log(`Server running on port ${PORT}`);
    console.log(`AI planner: ${ai.label}${ai.provider === "offline" ? " (set GEMINI_API_KEY in server/.env to use Gemini)" : `, model ${process.env.GEMINI_MODEL || "gemini-3.5-flash-lite"}; falls back to the offline planner`}`);
    startDailyPlanScheduler();
});
