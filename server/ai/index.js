// ---------------------------------------------------------------------------
// AI for MissionOS: one place the rest of the server calls.
//
//   generatePlan({ userId, day, input, contexts })  -> today's tasks per goal
//   middayCheck({ userId, day, input })             -> suggested changes after 13:00
//
// Provider: AI_PROVIDER=gemini|offline (default: gemini when GEMINI_API_KEY
// is set). To add a provider, give it the same shape as providers/gemini.js
// (name, label, isConfigured, model, isQuotaError, generateJSON) and list it
// in PROVIDERS.
//
// Rules for every call:
//   - at most DAILY_CAP calls per user per day (then: offline)
//   - answer isn't valid JSON / doesn't match the schema -> retry once -> offline
//   - 429 / quota used up -> offline, no retry
//   - any other error -> offline
//   - every call is logged (model, latency, tokens) to the console and AiCall
// ---------------------------------------------------------------------------

import * as gemini from "./providers/gemini.js";
import { offlinePlan, offlineMidday, label as offlineLabel } from "./offline.js";
import { planSchema, planJsonSchema, middaySchema, middayJsonSchema } from "./schemas.js";
import { PLAN_SYSTEM, MIDDAY_SYSTEM } from "./prompts.js";
import { carryOver, fitToBudget } from "../services/ai/templatePlanner.js";
import AiCall from "../models/AiCall.js";

const PROVIDERS = { gemini };
export const DAILY_CAP = 10;

const provider = () => {
  const wanted = (process.env.AI_PROVIDER || "gemini").trim().toLowerCase();
  const p = PROVIDERS[wanted];
  return p && p.isConfigured() ? p : null;
};

// For Settings: "AI: Gemini" or "AI: Offline planner".
export const aiStatus = () => {
  const p = provider();
  return p ? { provider: p.name, label: p.label } : { provider: "offline", label: offlineLabel };
};

class InvalidAnswer extends Error {}

const log = async (entry) => {
  const { kind, model, latencyMs, inputTokens = 0, outputTokens = 0, result, error } = entry;
  console.log(
    `[ai] ${kind} ${model} ${latencyMs}ms tokens ${inputTokens} in / ${outputTokens} out: ${result}${error ? ` (${error})` : ""}`,
  );
  try {
    await AiCall.create(entry);
  } catch (e) {
    console.warn(`[ai] couldn't save the call log: ${e.message}`);
  }
};

// Ask the provider for JSON that passes `schema`. Returns the data, or null
// when the offline planner should be used instead.
const ask = async ({ userId, day, kind, system, input, jsonSchema, schema }) => {
  const p = provider();
  if (!p) return null;

  for (let attempt = 1; attempt <= 2; attempt += 1) {
    const used = await AiCall.countDocuments({ user: userId, day });
    if (used >= DAILY_CAP) {
      console.log(`[ai] ${kind}: daily cap of ${DAILY_CAP} calls reached, using the offline planner`);
      return null;
    }

    const base = { user: userId, day, kind, provider: p.name, model: p.model() };
    const started = Date.now();
    let reply;
    try {
      reply = await p.generateJSON({ system, prompt: JSON.stringify(input), jsonSchema });
    } catch (error) {
      const quota = p.isQuotaError(error);
      await log({ ...base, latencyMs: Date.now() - started, result: quota ? "quota" : "error", error: error.message?.slice(0, 300) });
      return null; // quota: no retry; other errors: offline too
    }

    const usage = { latencyMs: Date.now() - started, inputTokens: reply.usage.input, outputTokens: reply.usage.output };
    try {
      let json;
      try {
        json = JSON.parse(reply.text);
      } catch {
        throw new InvalidAnswer("not JSON");
      }
      const parsed = schema.safeParse(json);
      if (!parsed.success) throw new InvalidAnswer(parsed.error.issues[0]?.message || "schema");
      await log({ ...base, ...usage, result: "ok" });
      return parsed.data;
    } catch (error) {
      await log({ ...base, ...usage, result: "invalid", error: error.message });
      if (attempt === 2) return null;
    }
  }
  return null;
};

// input: the compact JSON sent to the model (see dailyPlanService.planInput).
// contexts: [{ goal, phase, yesterday, ... }], used to check the answer and
// for the offline planner.
// Returns { message, source, goals: [{ goalId, title, tasks, source, journeySummary, phaseItemsDone }] }
export const generatePlan = async ({ userId, day, input, contexts }) => {
  const ai = await ask({ userId, day, kind: "plan", system: PLAN_SYSTEM, input, jsonSchema: planJsonSchema, schema: planSchema });
  const offline = offlinePlan(contexts);

  const goals = contexts.map((ctx) => {
    const id = String(ctx.goal._id);
    const answer = ai?.goals.find((g) => g.goalId === id);
    if (!answer) return { ...offline.goals.find((g) => g.goalId === id), source: "offline" };

    // Keep the carry-over counters for tasks the model brought back.
    const carried = carryOver(ctx.yesterday || []);
    const tasks = answer.tasks.map((t) => {
      const match = carried.find((c) => c.title.toLowerCase() === t.title.toLowerCase());
      return { ...t, carryCount: match?.carryCount || 0, skipCount: match?.skipCount || 0 };
    });
    const items = new Set(ctx.phase?.focus || []);

    return {
      goalId: id,
      title: ctx.phase?.title || "Today",
      tasks: fitToBudget(tasks, Math.round((ctx.goal.estimatedDailyHours || 2) * 60)),
      source: "gemini",
      journeySummary: answer.journeySummary,
      phaseItemsDone: answer.phaseItemsDone.filter((item) => items.has(item)),
    };
  });

  const usedAI = goals.some((g) => g.source !== "offline");
  return { message: usedAI ? ai.message : offline.message, source: usedAI ? "gemini" : "offline", goals };
};

// input: { now, dayLeftShare, goals: [{ goalId, title, hoursPerDay, tasks: [{ taskId, title, minutes, status }] }] }
// Returns { message, changes: [{ goalId, moveToTomorrow: [taskId], add: [task] }], source }
export const middayCheck = async ({ userId, day, input }) => {
  const ai = await ask({
    userId,
    day,
    kind: "midday",
    system: MIDDAY_SYSTEM,
    input,
    jsonSchema: middayJsonSchema,
    schema: middaySchema,
  });
  if (!ai) return { ...offlineMidday(input), source: "offline" };

  // Only open tasks of the right goal can be moved.
  const changes = ai.changes
    .map((c) => {
      const goal = input.goals.find((g) => g.goalId === c.goalId);
      if (!goal) return null;
      const open = new Set(goal.tasks.filter((t) => t.status === "todo").map((t) => t.taskId));
      return { goalId: c.goalId, moveToTomorrow: c.moveToTomorrow.filter((id) => open.has(id)), add: c.add };
    })
    .filter((c) => c && (c.moveToTomorrow.length || c.add.length));

  return { message: ai.message, changes, source: "gemini" };
};
