// OpenAI. Reads OPENAI_API_KEY and OPENAI_MODEL (per-job models: see ai/index.js).
// Same shape as providers/gemini.js, so switching is only AI_PROVIDER=openai in .env.
import OpenAI from "openai";

export const OPENAI_DEFAULT_MODEL = "gpt-4o-mini";

let client = null;
const getClient = () => {
  if (!client) client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY.trim(), timeout: 40000, maxRetries: 0 });
  return client;
};

export const name = "openai";
export const label = "OpenAI";
export const isConfigured = () => Boolean(process.env.OPENAI_API_KEY?.trim());
export const model = () => process.env.OPENAI_MODEL?.trim() || OPENAI_DEFAULT_MODEL;
export const fallbackModel = () => process.env.OPENAI_FALLBACK_MODEL?.trim() || model();

// 429 with "insufficient_quota" / rate limits: don't retry those.
export const isQuotaError = (error) =>
  error?.status === 429 || /insufficient_quota|rate.?limit|quota/i.test(error?.message || "");

// One call with a JSON Schema answer format (Responses API).
// Not strict: zod checks the answer afterwards (strict mode would need every
// field required and no optional ones). Returns { text, usage: { input, output } }.
export const generateJSON = async ({ system, prompt, jsonSchema, temperature = 0.4, useModel }) => {
  const chosen = useModel || model();
  const response = await getClient().responses.create({
    model: chosen,
    instructions: system,
    input: prompt,
    // Reasoning models (o-series, gpt-5) don't take a temperature.
    ...(/^(o\d|gpt-5)/.test(chosen) ? {} : { temperature }),
    text: { format: { type: "json_schema", name: "answer", schema: jsonSchema, strict: false } },
  });
  const usage = response.usage || {};
  return {
    text: response.output_text || "",
    usage: { input: usage.input_tokens || 0, output: usage.output_tokens || 0 },
  };
};
