"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { hasApiKey } from "@/lib/claude-api";
import { API_KEY_SETTING, EMAIL_MODEL_SETTING, MODEL_SETTING } from "@/lib/claude-mode";
import { db } from "@/lib/db";
import { loadKeys } from "@/lib/keys";
import { MODEL_ID } from "@/lib/models";
import type { Result } from "@/lib/studio-actions";

const set = (key: string, value: string) => db.setting.upsert({ where: { key }, create: { key, value }, update: { value } });

export async function setClaudeApiAction(on: boolean): Promise<Result> {
  await requireUser();
  await loadKeys(db);
  if (on && !hasApiKey()) return { ok: false, message: "Add an API key first; see the note below." };
  await set(API_KEY_SETTING, on ? "1" : "0");
  revalidatePath("/", "layout");
  return { ok: true, message: on ? "Claude API is on. Emails are now written with it and billed to your API account. Demos still use the Claude CLI." : "Other drafts use the Claude CLI. Analyze on Clients still uses the API for email drafts." };
}

export async function setClaudeModelAction(model: string): Promise<Result> {
  await requireUser();
  await set(MODEL_SETTING, z.string().regex(MODEL_ID).parse(model));
  revalidatePath("/settings");
  return { ok: true, message: `New demos will use ${model}.` };
}

export async function setEmailModelAction(model: string): Promise<Result> {
  await requireUser();
  await set(EMAIL_MODEL_SETTING, z.string().regex(MODEL_ID).parse(model));
  revalidatePath("/settings");
  return { ok: true, message: `New emails will be written with ${model}.` };
}
