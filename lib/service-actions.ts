"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { EMAIL_MODEL_SETTING } from "@/lib/claude-mode";
import { MODEL_ID } from "@/lib/models";
import { SERVICES, SERVICES_KEY, savedServices } from "@/lib/services";
import type { Result } from "@/lib/studio-actions";

export async function saveServicesAction(ids: string[]): Promise<Result> {
  await requireUser();
  const list = savedServices(JSON.stringify(z.array(z.string().max(40)).max(20).parse(ids)));
  const value = JSON.stringify(list);
  await db.setting.upsert({ where: { key: SERVICES_KEY }, create: { key: SERVICES_KEY, value }, update: { value } });
  revalidatePath("/leads");
  revalidatePath("/workflow"); revalidatePath("/search");
  return { ok: true, message: list.length ? `Analyze will write one email about: ${list.map((id) => SERVICES[id]).join(", ")}.` : "Analyze will write one general email." };
}

/** The Analyze popup's choices: which email model and which services. Kept until you change them. */
export async function saveAnalyzeSettingsAction(model: string, ids: string[]): Promise<Result> {
  await requireUser();
  const m = z.string().regex(MODEL_ID).parse(model);
  await db.setting.upsert({ where: { key: EMAIL_MODEL_SETTING }, create: { key: EMAIL_MODEL_SETTING, value: m }, update: { value: m } });
  const r = await saveServicesAction(ids);
  revalidatePath("/settings");
  return { ok: true, message: `Saved: ${m}. ${r.message}` };
}
