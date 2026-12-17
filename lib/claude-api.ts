// Claude through the API, for when it is switched on in Settings. No tools are given, so text from a
// client's website cannot make it do anything.
import Anthropic from "@anthropic-ai/sdk";
import { getKey } from "./keys";
import { MODELS } from "./models";

export const hasApiKey = () => !!getKey("ANTHROPIC_API_KEY");

function client() {
  const apiKey = getKey("ANTHROPIC_API_KEY");
  if (!apiKey) throw new Error("The Claude API is switched on but there is no API key here. Add ANTHROPIC_API_KEY, or switch the API off in Settings.");
  return new Anthropic({ apiKey });
}

/** These can hand a declined request to another model instead of stopping. */
const HAS_FALLBACK = /^claude-(opus-5|fable-5|sonnet-5-5)/;

export async function runApi(prompt: string, system: string, model: string, signal?: AbortSignal) {
  try {
    const stream = client().beta.messages.stream(
      {
        model,
        max_tokens: 64000,
        system,
        messages: [{ role: "user", content: prompt }],
        ...(HAS_FALLBACK.test(model) && { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }),
      },
      { signal },
    );
    const reply = await stream.finalMessage();
    if (reply.stop_reason === "refusal") throw new Error("Claude declined this request.");
    if (reply.stop_reason === "max_tokens") throw new Error("The answer was too long and was cut off. Ask for something shorter.");
    return reply.content.map((block) => (block.type === "text" ? block.text : "")).join("");
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) throw new Error("The Claude API key was refused. Check ANTHROPIC_API_KEY.");
    if (e instanceof Anthropic.NotFoundError) throw new Error(`The model ${model} is not available to this API key. Choose another in Settings.`);
    if (e instanceof Anthropic.RateLimitError) throw new Error("The Claude API rate limit was reached. Try again in a minute.");
    if (e instanceof Anthropic.APIError) throw new Error(`Claude API: ${e.message.slice(0, 300)}`);
    throw e;
  }
}

let listed: { at: number; models: Record<string, string> } | undefined;

/** The built-in list, plus whatever else the API key can use. */
export async function availableModels() {
  if (!hasApiKey()) return MODELS;
  if (!listed || Date.now() - listed.at > 60 * 60_000) {
    try {
      const models: Record<string, string> = {};
      for await (const m of client().models.list({ limit: 100 }, { timeout: 8000, maxRetries: 0 })) models[m.id] = m.display_name;
      listed = { at: Date.now(), models };
    } catch {
      return MODELS;
    }
  }
  return { ...listed.models, ...MODELS };
}
