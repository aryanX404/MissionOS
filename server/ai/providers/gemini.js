// Gemini (Google AI, free tier). Reads GEMINI_API_KEY and GEMINI_MODEL.
import { GoogleGenAI } from "@google/genai";

export const GEMINI_DEFAULT_MODEL = "gemini-3.5-flash-lite";

let client = null;
const getClient = () => {
  if (!client) client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY, httpOptions: { timeout: 25000 } });
  return client;
};

export const name = "gemini";
export const label = "Gemini";
export const isConfigured = () => Boolean(process.env.GEMINI_API_KEY?.trim());
export const model = () => process.env.GEMINI_MODEL?.trim() || GEMINI_DEFAULT_MODEL;
// Used for the one retry after a server error (e.g. 503 "high demand" on the main model).
export const fallbackModel = () => process.env.GEMINI_FALLBACK_MODEL?.trim() || "gemini-3.1-flash-lite";

// True for "too many requests" / "quota used up": don't retry those.
export const isQuotaError = (error) =>
  error?.status === 429 || /RESOURCE_EXHAUSTED|quota|rate.?limit/i.test(error?.message || "");

// One call in JSON mode. Returns { text, usage: { input, output } }.
export const generateJSON = async ({ system, prompt, jsonSchema, temperature = 0.4, useModel }) => {
  const response = await getClient().models.generateContent({
    model: useModel || model(),
    contents: prompt,
    config: {
      systemInstruction: system,
      temperature,
      responseMimeType: "application/json",
      responseJsonSchema: jsonSchema,
    },
  });
  const usage = response.usageMetadata || {};
  return {
    text: response.text || "",
    usage: { input: usage.promptTokenCount || 0, output: usage.candidatesTokenCount || 0 },
  };
};
