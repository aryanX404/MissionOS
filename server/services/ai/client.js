import OpenAI from "openai";

// The OpenAI client is created only when an API key exists.
// Without a key, getOpenAIClient() returns null and MissionOS uses the
// built-in template planner instead (see planner.js).
let client = null;

export const hasOpenAIKey = () => Boolean(process.env.OPENAI_API_KEY?.trim());

export const getOpenAIClient = () => {
  if (!hasOpenAIKey()) return null;

  if (!client) {
    client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY.trim() });
  }

  return client;
};

export const getModel = () => process.env.OPENAI_MODEL || "gpt-4o-mini";
