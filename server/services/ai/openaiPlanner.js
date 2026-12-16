// Planner that calls OpenAI. Used only when OPENAI_API_KEY is set.
// Every function returns the same shape as templatePlanner.js.

import { getOpenAIClient, getModel } from "./client.js";
import { SYSTEM_PROMPT, COACH_PROMPT, DAILY_PLAN_PROMPT } from "./plannerPrompt.js";
import {
  roadmapSchema,
  dailyMissionSchema,
  dailyPlanSchema,
  isValidRoadmap,
  isValidMission,
  validateDailyPlan,
} from "./schema.js";

// Ask the model for JSON and parse it.
const askForJSON = async (systemPrompt, userPrompt, temperature = 0.6) => {
  const response = await getOpenAIClient().chat.completions.create({
    model: getModel(),
    response_format: { type: "json_object" },
    temperature,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
  });

  return JSON.parse(response.choices[0].message.content);
};

const describeGoal = (goal) => `
Goal: ${goal.title}
Description: ${goal.description || "-"}
Deadline: ${goal.deadline ? new Date(goal.deadline).toDateString() : "none"}
Hours available per day: ${goal.estimatedDailyHours}
`;

export const openaiRoadmap = async (goal, totalDays) => {
  const prompt = `${describeGoal(goal)}
Days available: ${totalDays}

Create a roadmap of 3 to 6 phases whose durationDays add up to about ${totalDays}.
Each phase needs 2-4 short "focus" topics; daily missions are built from them.
Return JSON exactly in this shape:
${JSON.stringify(roadmapSchema, null, 2)}`;

  const data = await askForJSON(SYSTEM_PROMPT, prompt);
  if (!isValidRoadmap(data)) throw new Error("AI returned an invalid roadmap.");

  return data.roadmap.map((p, i) => ({
    phase: i + 1,
    title: p.title,
    description: p.description || "",
    focus: p.focus.slice(0, 5),
    durationDays: Math.max(1, Number(p.durationDays) || 7),
  }));
};

export const openaiDailyMission = async (goal, phase, context = {}) => {
  const prompt = `${describeGoal(goal)}
Current phase: ${phase.title} - ${phase.description}
Phase focus topics: ${phase.focus.join(", ")}
Day ${context.dayInPhase + 1} of this phase.
Yesterday's completion: ${context.yesterdayCompletion ?? "no mission yesterday"}%

Create today's mission: 2-5 concrete tasks whose minutes add up to at most
${Math.round(goal.estimatedDailyHours * 60)} minutes. If yesterday was below 50%,
make today lighter and include a catch-up task.
Return JSON exactly in this shape:
${JSON.stringify(dailyMissionSchema, null, 2)}`;

  const data = await askForJSON(SYSTEM_PROMPT, prompt);
  if (!isValidMission(data)) throw new Error("AI returned an invalid mission.");

  return {
    title: data.title || phase.title,
    tasks: data.tasks.slice(0, 6).map((t) => ({
      title: t.title,
      reason: t.reason || "",
      minutes: Number(t.minutes) || 30,
    })),
  };
};

export const openaiCoachReply = async (snapshot, message, history = []) => {
  const response = await getOpenAIClient().chat.completions.create({
    model: getModel(),
    temperature: 0.7,
    messages: [
      {
        role: "system",
        content: `${COACH_PROMPT}\nUser snapshot (JSON):\n${JSON.stringify(snapshot)}`,
      },
      ...history.map((m) => ({ role: m.role, content: m.content })),
      { role: "user", content: message },
    ],
  });

  return response.choices[0].message.content.trim();
};

// Today's plan for all of a user's goals in one request.
// contexts: [{ goal, phase, daysLeft, history: [{ day, tasks: [{ title, minutes, status }] }] }]
// Returns { goalId: [{ title, minutes }] } for the goals the model planned validly.
export const openaiDailyPlan = async (contexts, today, userContext = {}) => {
  const input = {
    today,
    // The user's own habits (not yours to plan) and their notes on recent days.
    habitsLast7Days: userContext.habits || [],
    endOfDayNotes: userContext.notes || [],
    goals: contexts.map(({ goal, phase, daysLeft, history }) => ({
      goalId: String(goal._id),
      title: goal.title,
      whatSuccessLooksLike: goal.description || "",
      deadline: goal.deadline ? new Date(goal.deadline).toISOString().slice(0, 10) : null,
      daysLeft,
      hoursPerDay: goal.estimatedDailyHours,
      maxMinutesToday: Math.round(goal.estimatedDailyHours * 60),
      currentPhase: phase
        ? { title: phase.title, description: phase.description, focus: phase.focus }
        : null,
      // Oldest first. status: done | skipped | moved (to the next day) | missed (never touched).
      last7Days: history,
    })),
  };

  const prompt = `Plan today for this user.
Input (JSON):
${JSON.stringify(input, null, 2)}

Return JSON exactly in this shape, one entry per goal:
${JSON.stringify(dailyPlanSchema, null, 2)}`;

  const data = await askForJSON(DAILY_PLAN_PROMPT, prompt, 0.4);
  const ids = contexts.map((c) => String(c.goal._id));
  const valid = validateDailyPlan(data, ids);
  if (Object.keys(valid).length === 0) throw new Error("AI returned an invalid daily plan.");
  return valid;
};
