/** The creation tools exist only where this is set: your own computer. The hosted site never sets it. */
export const STUDIO = process.env.STUDIO_TOOLS === "1";

export const MODELS = ["claude-opus-5-5", "claude-sonnet-5-5", "claude-haiku-5-5"] as const;
