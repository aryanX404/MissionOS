// Checks that the AI provider works: `npm run check:ai` (in server/).
// Makes one tiny Gemini call in JSON mode and prints the model, latency and
// tokens, or what went wrong. Doesn't touch the database or the daily cap.
import "dotenv/config";
import * as gemini from "../ai/providers/gemini.js";
import { aiStatus } from "../ai/index.js";

const status = aiStatus();
console.log(`AI_PROVIDER: ${process.env.AI_PROVIDER || "(not set, gemini)"} -> ${status.label}`);

if (status.provider !== "gemini") {
  console.log(
    gemini.isConfigured()
      ? "AI_PROVIDER is set to offline, so Gemini is never called."
      : "GEMINI_API_KEY is empty in server/.env. Get a free key at https://aistudio.google.com/apikey",
  );
  process.exit(1);
}

const started = Date.now();
try {
  const reply = await gemini.generateJSON({
    system: "Answer only with JSON in the given schema.",
    prompt: 'Return {"ok": true, "task": "<one short study task for learning SQL>"}',
    jsonSchema: {
      type: "object",
      properties: { ok: { type: "boolean" }, task: { type: "string" } },
      required: ["ok", "task"],
    },
  });
  const json = JSON.parse(reply.text);
  console.log(`OK: ${gemini.model()} answered in ${Date.now() - started} ms (${reply.usage.input} tokens in / ${reply.usage.output} out)`);
  console.log(`Sample task: ${json.task}`);
} catch (error) {
  const kind = gemini.isQuotaError(error) ? "Quota / rate limit reached (429)" : "Error";
  // "fetch failed" = never reached Google (network, DNS, proxy, firewall); the cause says which.
  const cause = error.cause ? ` (cause: ${error.cause.code || error.cause.message || error.cause})` : "";
  console.log(`${kind} after ${Date.now() - started} ms: ${error.message?.slice(0, 300)}${cause}`);
  process.exit(1);
}
