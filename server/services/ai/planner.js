// ---------------------------------------------------------------------------
// Planner: the single entry point the rest of the server uses for "AI".
//
// It picks a provider:
//   - OPENAI_API_KEY set   -> OpenAI (openaiPlanner.js)
//   - no key, or API fails -> template planner (templatePlanner.js)
//
// Controllers never need to know which one ran. Each result says its
// `source` ("openai" or "template") so the UI can show it.
// ---------------------------------------------------------------------------

import { hasOpenAIKey, getModel } from "./client.js";
import {
  templateRoadmap,
  templateDailyMission,
  templateCoachReply,
} from "./templatePlanner.js";
import {
  openaiRoadmap,
  openaiDailyMission,
  openaiCoachReply,
} from "./openaiPlanner.js";

export const getAIStatus = () =>
  hasOpenAIKey()
    ? { provider: "openai", model: getModel() }
    : { provider: "template", model: "MissionOS offline planner" };

// Try OpenAI first (if a key exists), fall back to the template on any error.
const withFallback = async (openaiFn, templateFn) => {
  if (hasOpenAIKey()) {
    try {
      return { result: await openaiFn(), source: "openai" };
    } catch (error) {
      console.warn(`OpenAI failed, using template planner: ${error.message}`);
    }
  }

  return { result: templateFn(), source: "template" };
};

export const generateRoadmap = (goal, totalDays) =>
  withFallback(
    () => openaiRoadmap(goal, totalDays),
    () => templateRoadmap(goal, totalDays),
  );

export const generateDailyMission = (goal, phase, context) =>
  withFallback(
    () => openaiDailyMission(goal, phase, context),
    () => templateDailyMission(goal, phase, context),
  );

export const regenerateMission = (goal, phase, context) =>
  generateDailyMission(goal, phase, context);

export const generateCoachReply = (snapshot, message, history) =>
  withFallback(
    () => openaiCoachReply(snapshot, message, history),
    () => templateCoachReply(snapshot, message),
  );

// The daily plan itself is made by server/ai/index.js (Gemini or offline).
