import mongoose from "mongoose";

// One row per call to an AI provider: used for the daily cap and to see
// model, latency and tokens.
const aiCallSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    day: { type: String, required: true }, // YYYY-MM-DD
    // plan, midday, lighter, swap, coach, goalchat, roadmap, estimate, week,
    // intake, smart, feasibility, milestones, outline, weekplan, ...
    kind: { type: String, required: true },
    provider: String,
    model: String,
    latencyMs: Number,
    inputTokens: Number,
    outputTokens: Number,
    // ok | invalid (bad JSON / failed the schema) | quota | error
    result: { type: String, default: "ok" },
    error: String,
  },
  { timestamps: true },
);

aiCallSchema.index({ user: 1, day: 1 });

export default mongoose.model("AiCall", aiCallSchema);
