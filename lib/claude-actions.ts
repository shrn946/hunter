"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { hasApiKey } from "@/lib/claude-api";
import { API_KEY_SETTING, MODEL_SETTING } from "@/lib/claude-mode";
import { db } from "@/lib/db";
import { MODEL_ID } from "@/lib/models";
import type { Result } from "@/lib/studio-actions";

const set = (key: string, value: string) => db.setting.upsert({ where: { key }, create: { key, value }, update: { value } });

export async function setClaudeApiAction(on: boolean): Promise<Result> {
  await requireUser();
  if (on && !hasApiKey()) return { ok: false, message: "Add an API key first; see the note below." };
  await set(API_KEY_SETTING, on ? "1" : "0");
  revalidatePath("/", "layout");
  return { ok: true, message: on ? "Claude API is on. Analyses, proposals and demos now use it and are billed to your API account." : "Claude API is off. The Claude on your own computer is used." };
}

export async function setClaudeModelAction(model: string): Promise<Result> {
  await requireUser();
  await set(MODEL_SETTING, z.string().regex(MODEL_ID).parse(model));
  revalidatePath("/settings");
  return { ok: true, message: `New analyses, proposals and demos will use ${model}.` };
}
