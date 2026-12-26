// What the AI must return, twice: as JSON Schema (sent to Gemini so it
// answers in that shape) and as zod (to check the answer before using it).
import { z } from "zod";

const task = z.object({
  title: z.string().trim().min(3).max(200),
  minutes: z.number().int().min(5).max(240),
  why: z.string().trim().max(240).default(""),
});

// A planned task: at most 45 minutes, with the detail shown when it's opened.
const planTask = task.extend({
  minutes: z.number().int().min(5).max(45),
  steps: z.array(z.string().trim().min(1).max(160)).max(4).default([]),
  doneWhen: z.string().trim().max(200).default(""),
  resource: z.string().trim().max(160).default(""),
  // Internal (services/dayScore.js). A bad number is no reason to lose the plan.
  weight: z.number().int().min(1).max(5).catch(3),
  hard: z.number().int().min(1).max(3).catch(2),
  replaces: z.string().trim().max(10).catch(""),
});

// A push notification. "{name}" is filled in by the server.
export const nudgeSchema = z.object({
  title: z.string().trim().min(3).max(80),
  body: z.string().trim().min(3).max(200),
});

export const planSchema = z.object({
  message: z.string().trim().min(1).max(400),
  notification: nudgeSchema.nullable().catch(null),
  goals: z
    .array(
      z.object({
        goalId: z.string().min(1),
        tasks: z.array(planTask).max(8),
        journeySummary: z
          .string()
          .trim()
          .max(2400)
          .refine((s) => s.split(/\s+/).length <= 300, "journeySummary over 300 words"),
        phaseItemsDone: z.array(z.string()).max(20).default([]),
      }),
    )
    .min(1),
});

export const middaySchema = z.object({
  message: z.string().trim().min(1).max(400),
  changes: z
    .array(
      z.object({
        goalId: z.string().min(1),
        moveToTomorrow: z.array(z.string()).max(5).default([]),
        add: z.array(task).max(2).default([]),
      }),
    )
    .max(10)
    .default([]),
});

const taskJson = {
  type: "object",
  properties: {
    title: { type: "string", description: "One concrete action, starting with a verb" },
    minutes: { type: "integer", minimum: 5, maximum: 240 },
    why: { type: "string", description: "One short sentence: why this task today" },
  },
  required: ["title", "minutes", "why"],
};

export const nudgeJsonSchema = {
  type: "object",
  properties: {
    title: { type: "string", description: "At most 45 characters, contains {name}" },
    body: { type: "string", description: "At most 120 characters" },
  },
  required: ["title", "body"],
};

export const planJsonSchema = {
  type: "object",
  properties: {
    notification: { ...nudgeJsonSchema, description: "The 5 AM notification that today's plan is ready" },
    message: { type: "string", description: "1-2 sentences to the user about today" },
    goals: {
      type: "array",
      items: {
        type: "object",
        properties: {
          goalId: { type: "string" },
          tasks: { type: "array", items: taskJson, minItems: 1, maxItems: 4 },
          journeySummary: { type: "string", description: "Updated summary of the journey so far, at most 300 words" },
          phaseItemsDone: {
            type: "array",
            items: { type: "string" },
            description: "Items of the current phase the user has now covered, copied exactly",
          },
        },
        required: ["goalId", "tasks", "journeySummary", "phaseItemsDone"],
      },
    },
  },
  required: ["message", "notification", "goals"],
};

const planTaskJson = {
  type: "object",
  properties: {
    title: { type: "string", description: "One concrete action, starting with a verb" },
    minutes: { type: "integer", minimum: 5, maximum: 45, description: "At most 45: split longer work into several tasks" },
    why: { type: "string", description: "One short sentence: why this task today" },
    steps: { type: "array", items: { type: "string" }, minItems: 2, maxItems: 4, description: "2-4 short steps" },
    doneWhen: { type: "string", description: "One clear check that the task is finished" },
    resource: {
      type: "string",
      description: "A search query or the name of a well-known doc/book/course. Never a URL.",
    },
    weight: { type: "integer", minimum: 1, maximum: 5, description: "How much it matters for the goal: 5 moves a target, 1 is a nice extra" },
    hard: { type: "integer", minimum: 1, maximum: 3, description: "3 needs full focus, 2 takes some effort, 1 is easy" },
    replaces: { type: "string", description: "The id of the stuck backToday task this is a smaller version of, else empty" },
  },
  required: ["title", "minutes", "why", "steps", "doneWhen", "resource", "weight", "hard", "replaces"],
};
planJsonSchema.properties.goals.items.properties.tasks = { type: "array", items: planTaskJson, minItems: 0, maxItems: 8 };

// ---- Coach ---------------------------------------------------------------
// A reply, and optionally changes to today's plan that only happen on "Apply".
export const coachSchema = z.object({
  reply: z.string().trim().min(1).max(1500),
  proposal: z
    .object({
      summary: z.string().trim().max(200).default(""),
      keepTaskIds: z.array(z.string()).max(30).default([]),
      moveToTomorrow: z.array(z.string()).max(30).default([]),
      add: z.array(z.object({ goalId: z.string(), title: z.string().trim().min(3).max(200), minutes: z.number().int().min(5).max(45) })).max(3).default([]),
    })
    .nullable()
    .default(null),
});

export const coachJsonSchema = {
  type: "object",
  properties: {
    reply: { type: "string", description: "Your answer: short, specific, plain text, at most ~120 words" },
    proposal: {
      type: "object",
      description: "Only when the user should change today's plan. Leave out otherwise.",
      properties: {
        summary: { type: "string", description: "One line, e.g. 'Do only the ROS 2 node task, move 3 tasks to tomorrow'" },
        keepTaskIds: { type: "array", items: { type: "string" }, description: "Open taskIds the user should do today" },
        moveToTomorrow: { type: "array", items: { type: "string" }, description: "Open taskIds to move to tomorrow" },
        add: {
          type: "array",
          maxItems: 3,
          items: {
            type: "object",
            properties: { goalId: { type: "string" }, title: { type: "string" }, minutes: { type: "integer", minimum: 5, maximum: 45 } },
            required: ["goalId", "title", "minutes"],
          },
        },
      },
      required: ["summary", "keepTaskIds", "moveToTomorrow", "add"],
    },
  },
  required: ["reply"],
};

// ---- Roadmap ---------------------------------------------------------------
export const roadmapSchema = z.object({
  phases: z
    .array(
      z.object({
        title: z.string().trim().min(2).max(120),
        description: z.string().trim().max(400).default(""),
        focus: z.array(z.string().trim().min(2).max(120)).min(1).max(8),
        estimatedHours: z.number().min(1).max(2000),
      }),
    )
    .min(2)
    .max(8),
});

export const roadmapJsonSchema = {
  type: "object",
  properties: {
    phases: {
      type: "array",
      minItems: 2,
      maxItems: 8,
      items: {
        type: "object",
        properties: {
          title: { type: "string" },
          description: { type: "string", description: "1-2 sentences" },
          focus: { type: "array", items: { type: "string" }, minItems: 2, maxItems: 6, description: "Concrete topics/outcomes" },
          estimatedHours: { type: "number", description: "Realistic hours of focused work for this phase, for this person" },
        },
        required: ["title", "description", "focus", "estimatedHours"],
      },
    },
  },
  required: ["phases"],
};

// Hours per phase for a roadmap made before estimates existed.
export const estimateSchema = z.object({ hours: z.array(z.number().min(0).max(2000)).min(1).max(12) });
export const estimateJsonSchema = {
  type: "object",
  properties: { hours: { type: "array", items: { type: "number" }, description: "Hours of focused work per phase, in order" } },
  required: ["hours"],
};

// ---- Weekly review -----------------------------------------------------------
export const weekSchema = z.object({
  summary: z.array(z.string().trim().min(1).max(220)).min(1).max(3),
  suggestion: z.object({
    text: z.string().trim().min(1).max(240),
    goalId: z.string().default(""),
    hoursPerDay: z.number().min(0).max(16).default(0),
  }),
});
export const weekJsonSchema = {
  type: "object",
  properties: {
    summary: { type: "array", items: { type: "string" }, minItems: 3, maxItems: 3, description: "Exactly 3 short lines" },
    suggestion: {
      type: "object",
      properties: {
        text: { type: "string", description: "One suggestion for next week" },
        goalId: { type: "string", description: "The goal it changes, or empty" },
        hoursPerDay: { type: "number", description: "New hours/day for that goal, or 0 for no change" },
      },
      required: ["text", "goalId", "hoursPerDay"],
    },
  },
  required: ["summary", "suggestion"],
};

export const middayJsonSchema = {
  type: "object",
  properties: {
    message: { type: "string", description: "1-2 sentences about how the day is going" },
    changes: {
      type: "array",
      items: {
        type: "object",
        properties: {
          goalId: { type: "string" },
          moveToTomorrow: { type: "array", items: { type: "string" }, description: "taskIds of open tasks to move" },
          add: { type: "array", items: taskJson, maxItems: 2 },
        },
        required: ["goalId", "moveToTomorrow", "add"],
      },
    },
  },
  required: ["message", "changes"],
};
