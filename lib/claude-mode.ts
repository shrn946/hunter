// Which way Claude is called, and with which model: two Settings rows the live site and this computer share.
import type { PrismaClient } from "@prisma/client";
import { loadKeys } from "./keys";
import { DEFAULT_MODEL } from "./models";

export const API_KEY_SETTING = "claude-api";
export const MODEL_SETTING = "model";
const fallback = process.env.CLAUDE_MODEL;

export async function claudeMode(db: PrismaClient) {
  // Whoever asks which way Claude is called needs the saved keys too.
  await loadKeys(db);
  const rows = await db.setting.findMany({ where: { key: { in: [API_KEY_SETTING, MODEL_SETTING] } } });
  const value = (key: string) => rows.find((r) => r.key === key)?.value;
  return { api: value(API_KEY_SETTING) === "1", model: value(MODEL_SETTING) ?? fallback ?? DEFAULT_MODEL };
}

/** Call before asking Claude anything: runClaude reads these two. */
export async function applyClaudeMode(db: PrismaClient) {
  const mode = await claudeMode(db);
  process.env.CLAUDE_API = mode.api ? "1" : "";
  process.env.CLAUDE_MODEL = mode.model;
  return mode;
}
