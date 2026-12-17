// The Claude models offered everywhere. Add a line here for a new one; with an API key, models the
// key can use appear in Settings by themselves.
export const MODELS: Record<string, string> = {
  "claude-opus-5-5": "Opus 5.5 (best quality)",
  "claude-sonnet-5-5": "Sonnet 5.5 (balanced)",
  "claude-haiku-5-5": "Haiku 5.5 (fastest, cheapest)",
  "claude-fable-5-2": "Fable 5.2 (most capable, costs most)",
};

export const DEFAULT_MODEL = "claude-opus-5-5";
/** Anything shaped like a model id, so a new one needs no other change. */
export const MODEL_ID = /^claude-[a-z0-9-]{2,60}$/;
