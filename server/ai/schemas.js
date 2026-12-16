// What the AI must return, twice: as JSON Schema (sent to Gemini so it
// answers in that shape) and as zod (to check the answer before using it).
import { z } from "zod";

const task = z.object({
  title: z.string().trim().min(3).max(200),
  minutes: z.number().int().min(5).max(240),
  why: z.string().trim().max(240).default(""),
});

export const planSchema = z.object({
  message: z.string().trim().min(1).max(400),
  goals: z
    .array(
      z.object({
        goalId: z.string().min(1),
        tasks: z.array(task).min(1).max(5),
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

export const planJsonSchema = {
  type: "object",
  properties: {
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
  required: ["message", "goals"],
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
