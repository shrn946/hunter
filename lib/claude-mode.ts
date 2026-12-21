// Which way Claude is called, and with which model: two Settings rows the live site and this computer share.
import type { PrismaClient } from "@prisma/client";
import { loadKeys } from "./keys";
import { DEFAULT_MODEL } from "./models";
import { STUDIO } from "./mode";

export const API_KEY_SETTING = "claude-api";
export const MODEL_SETTING = "model";
/** The model that writes emails. Demos use MODEL_SETTING (the Claude CLI, on your computer). */
export const EMAIL_MODEL_SETTING = "email-model";
const fallback = process.env.CLAUDE_MODEL;

export async function claudeMode(db: PrismaClient) {
  // Whoever asks which way Claude is called needs the saved keys too.
  await loadKeys(db);
  const rows = await db.setting.findMany({ where: { key: { in: [API_KEY_SETTING, MODEL_SETTING, EMAIL_MODEL_SETTING] } } });
  const value = (key: string) => rows.find((r) => r.key === key)?.value;
  const model = value(MODEL_SETTING) ?? fallback ?? DEFAULT_MODEL;
  // The live site has no Claude CLI, so it always writes emails with the API. Your computer follows the switch.
  return { api: !STUDIO || value(API_KEY_SETTING) === "1", model, emailModel: value(EMAIL_MODEL_SETTING) ?? model };
}

/** Call before asking Claude anything. The API is used for emails only (the writer asks for it itself); everything else uses the CLI. */
export async function applyClaudeMode(db: PrismaClient) {
  const mode = await claudeMode(db);
  process.env.CLAUDE_API = "";
  process.env.CLAUDE_MODEL = mode.model;
  return mode;
}
