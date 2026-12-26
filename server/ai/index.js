// ---------------------------------------------------------------------------
// AI for MissionOS: one place the rest of the server calls.
//
// Provider: AI_PROVIDER=gemini|openai|offline (default gemini). Each provider
// file (providers/gemini.js, providers/openai.js) has the same shape: name,
// label, isConfigured, model, fallbackModel, isQuotaError, generateJSON.
//
// Model per job (optional; default: the provider's own model setting):
//   AI_MODEL_PLAN   goal intake, feasibility, milestones, weekly plans, reviews
//   AI_MODEL_DAILY  daily tasks, midday check, nudge, swap
//   AI_MODEL_CHAT   coach and goal-review chat
//
// Rules for every call:
//   - at most AI_DAILY_CALL_LIMIT answers per user per day (default 40)
//   - answer isn't valid JSON / doesn't match the schema -> retry once
//   - 429 / quota used up -> no retry
//   - 5xx (e.g. 503 "high demand") -> retry once after 1 s on the fallback model
//   - every call is logged (provider, model, latency, tokens) to the console and AiCall
// When it still fails: daily tasks fall back to the offline planner (`ask`
// returns null); anything that would change a plan shows a friendly error
// instead (`askOrFail` throws), so a plan never changes silently.
// ---------------------------------------------------------------------------

import { aboutUser, ABOUT_NOTE } from "./aboutUser.js";
import { z } from "zod";
import * as gemini from "./providers/gemini.js";
import * as openai from "./providers/openai.js";
import { offlinePlan, offlineMidday, label as offlineLabel } from "./offline.js";
import * as schemas from "./schemas.js";
import { planSchema, planJsonSchema, middaySchema, middayJsonSchema, nudgeSchema, nudgeJsonSchema } from "./schemas.js";
import { PLAN_SYSTEM, NUDGE_SYSTEM, MIDDAY_SYSTEM, COACH_SYSTEM, ROADMAP_SYSTEM, ESTIMATE_SYSTEM, WEEK_SYSTEM } from "./prompts.js";
import { fitToBudget, smallerVersion } from "../services/ai/templatePlanner.js";
import AiCall from "../models/AiCall.js";
import { httpError } from "../middlewares/errorMiddleware.js";

const PROVIDERS = { gemini, openai };
// Answers per user per day (AI_DAILY_CALL_LIMIT; AI_DAILY_CAP is the old name).
export const DAILY_CAP = Math.max(1, Number(process.env.AI_DAILY_CALL_LIMIT || process.env.AI_DAILY_CAP) || 40);

// Which job each kind of call belongs to (picks AI_MODEL_<JOB>).
const JOB_OF = {
  plan: "DAILY",
  midday: "DAILY",
  nudge: "DAILY",
  swap: "DAILY",
  coach: "CHAT",
  goalchat: "CHAT",
};
const modelFor = (p, kind) => process.env[`AI_MODEL_${JOB_OF[kind] || "PLAN"}`]?.trim() || p.model();

const provider = () => {
  const wanted = (process.env.AI_PROVIDER || "gemini").trim().toLowerCase();
  const p = PROVIDERS[wanted];
  return p && p.isConfigured() ? p : null;
};

// True when a real AI is set up (AI_PROVIDER isn't "offline" and has a key).
export const aiConfigured = () => Boolean(provider());

// For Settings: "AI: Gemini" or "AI: Offline planner".
export const aiStatus = () => {
  const p = provider();
  return p
    ? {
        provider: p.name,
        label: p.label,
        models: { plan: modelFor(p, "milestones"), daily: modelFor(p, "plan"), chat: modelFor(p, "coach") },
      }
    : { provider: "offline", label: offlineLabel };
};

// JSON Schema for a zod schema, in the subset providers accept.
export const jsonSchemaOf = (schema) => {
  const clean = (node) => {
    if (Array.isArray(node)) return node.map(clean);
    if (!node || typeof node !== "object") return node;
    const out = {};
    for (const [key, value] of Object.entries(node)) {
      if (key === "$schema") continue;
      if ((key === "maximum" || key === "minimum") && Math.abs(value) > 1e9) continue;
      out[key] = clean(value);
    }
    return out;
  };
  return clean(z.toJSONSchema(schema));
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

// One call with retries. Returns { data } or { fail: "off" | "cap" | "quota" | "error" | "invalid" }.
const run = async ({ userId, day, kind, system: baseSystem, input: baseInput, jsonSchema, schema }) => {
  const p = provider();
  if (!p) return { fail: "off" };

  // The user's onboarding profile goes with every call (when they gave one).
  const about = await aboutUser(userId).catch(() => "");
  const withAbout = about && baseInput && typeof baseInput === "object" && !Array.isArray(baseInput);
  const input = withAbout ? { ...baseInput, aboutUser: about } : baseInput;
  const system = withAbout ? baseSystem + ABOUT_NOTE : baseSystem;

  let useModel = modelFor(p, kind);
  let fail = "error";
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    // Failed calls (503, 429) cost nothing: only answers count toward the cap.
    const used = await AiCall.countDocuments({ user: userId, day, result: { $in: ["ok", "invalid"] } });
    if (used >= DAILY_CAP) {
      console.log(`[ai] ${kind}: daily limit of ${DAILY_CAP} calls reached`);
      return { fail: "cap" };
    }

    const base = { user: userId, day, kind, provider: p.name, model: useModel };
    const started = Date.now();
    let reply;
    try {
      reply = await p.generateJSON({
        system,
        prompt: typeof input === "string" ? input : JSON.stringify(input),
        jsonSchema: jsonSchema || jsonSchemaOf(schema),
        useModel,
      });
    } catch (error) {
      const quota = p.isQuotaError(error);
      await log({ ...base, latencyMs: Date.now() - started, result: quota ? "quota" : "error", error: error.message?.slice(0, 300) });
      // "High demand" (503) and other server errors: one retry after a
      // second, on the fallback model. Quota (429) and anything else: stop.
      if (!quota && error.status >= 500 && attempt === 1) {
        await new Promise((resolve) => setTimeout(resolve, 1000));
        useModel = p.fallbackModel?.() || useModel;
        continue;
      }
      return { fail: quota ? "quota" : "error" };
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
      if (!parsed.success) throw new InvalidAnswer(`${parsed.error.issues[0]?.path?.join(".")}: ${parsed.error.issues[0]?.message || "schema"}`);
      await log({ ...base, ...usage, result: "ok" });
      return { data: parsed.data };
    } catch (error) {
      await log({ ...base, ...usage, result: "invalid", error: error.message });
      fail = "invalid";
    }
  }
  return { fail };
};

// The data, or null when the caller should use its offline version.
export const ask = async (options) => (await run(options)).data ?? null;

const FRIENDLY = {
  cap: "You've used today's AI limit. Try again tomorrow.",
  quota: "The AI service is out of quota right now. Try again later.",
  error: "The AI is busy right now. Nothing was changed; try again in a minute.",
  invalid: "The AI gave an answer we couldn't use. Nothing was changed; try again.",
};

// The data, or a 503 with a friendly message. `offline` (optional) is used
// when no AI is set up at all (AI_PROVIDER=offline).
export const askOrFail = async (options, offline) => {
  const { data, fail } = await run(options);
  if (data) return { data, source: provider().name };
  if (fail === "off" && offline) return { data: await offline(), source: "offline" };
  throw httpError(503, fail === "off" ? "No AI is set up on the server (AI_PROVIDER)." : FRIENDLY[fail]);
};

// Under this there's no room for a new task next to the ones that came back.
const MIN_NEW_MINUTES = 10;

// input: the compact JSON sent to the model (see dailyPlanService.planInput).
// contexts: [{ goal, phase, carried, minutesForNew, ... }], used to check the
// answer and for the offline planner. Unfinished tasks always come back: the AI
// can only make a stuck one smaller, never drop one.
// Returns { message, notification, source, goals: [{ goalId, title, tasks, source, journeySummary, phaseItemsDone }] }
export const generatePlan = async ({ userId, day, input, contexts }) => {
  const ai = await ask({ userId, day, kind: "plan", system: PLAN_SYSTEM, input, jsonSchema: planJsonSchema, schema: planSchema });
  const offline = offlinePlan(contexts);

  const goals = contexts.map((ctx) => {
    const id = String(ctx.goal._id);
    const answer = ai?.goals.find((g) => g.goalId === id);
    const written = answer?.tasks || [];

    const back = ctx.carried.map((task) => {
      if (!task.stuck) return task;
      const smaller = written.find((t) => t.replaces === task.id && t.minutes <= task.minutes);
      return smaller
        ? { ...smaller, weight: task.weight ?? smaller.weight, carryCount: task.carryCount, skipCount: 0 }
        : { ...task, ...smallerVersion(task), carryCount: task.carryCount, steps: task.steps.slice(0, 1) };
    });

    const titles = new Set([...ctx.carried, ...back].map((t) => t.title.toLowerCase()));
    const room = ctx.minutesForNew >= MIN_NEW_MINUTES;
    let fresh = room ? written.filter((t) => !t.replaces && !titles.has(t.title.toLowerCase())) : [];
    const offlineGoal = offline.goals.find((g) => g.goalId === id);
    const usable = answer && (fresh.length || back.length);
    if (!usable && room) fresh = offlineGoal.tasks;

    return {
      goalId: id,
      title: ctx.phase?.title || "Today",
      tasks: [...back, ...(fresh.length ? fitToBudget(fresh, ctx.minutesForNew) : [])],
      source: usable ? "ai" : "offline",
      journeySummary: answer?.journeySummary ?? null,
      phaseItemsDone: (answer?.phaseItemsDone || []).filter((item) => (ctx.phase?.focus || []).includes(item)),
    };
  });

  const usedAI = goals.some((g) => g.source !== "offline");
  return {
    message: usedAI ? ai.message : offline.message,
    notification: usedAI ? ai.notification : null,
    source: usedAI ? "ai" : "offline",
    goals,
  };
};

// One notification for an evening when too much was skipped: { title, body },
// or null (the caller then uses one of its own lines).
export const nudgeText = ({ userId, day, input }) =>
  ask({ userId, day, kind: "nudge", system: NUDGE_SYSTEM, input, jsonSchema: nudgeJsonSchema, schema: nudgeSchema });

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

  return { message: ai.message, changes, source: "ai" };
};

// ---- Coach, roadmap, estimates, weekly review ---------------------------
// Each returns the validated answer, or null (the caller then uses its
// offline version). Same cap, retry and logging rules as above.

export const coachAnswer = ({ userId, day, input }) =>
  ask({ userId, day, kind: "coach", system: COACH_SYSTEM, input, jsonSchema: schemas.coachJsonSchema, schema: schemas.coachSchema });

export const roadmapAnswer = ({ userId, day, input }) =>
  ask({ userId, day, kind: "roadmap", system: ROADMAP_SYSTEM, input, jsonSchema: schemas.roadmapJsonSchema, schema: schemas.roadmapSchema });

export const estimateAnswer = ({ userId, day, input }) =>
  ask({ userId, day, kind: "estimate", system: ESTIMATE_SYSTEM, input, jsonSchema: schemas.estimateJsonSchema, schema: schemas.estimateSchema });

export const weekAnswer = ({ userId, day, input }) =>
  ask({ userId, day, kind: "week", system: WEEK_SYSTEM, input, jsonSchema: schemas.weekJsonSchema, schema: schemas.weekSchema });
