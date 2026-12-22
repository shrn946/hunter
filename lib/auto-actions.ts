"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { AUTO_KEY } from "@/lib/auto-schedule";
import { db } from "@/lib/db";
import type { Result } from "@/lib/studio-actions";

/** Switches automatic 9:00 AM scheduling of newly written emails on or off. */
export async function setAutoScheduleAction(on: boolean): Promise<Result> {
  await requireUser();
  const value = on ? "on" : "off";
  await db.setting.upsert({ where: { key: AUTO_KEY }, create: { key: AUTO_KEY, value }, update: { value } });
  revalidatePath("/settings");
  return { ok: true, message: on ? "Automatic sending is on." : "Automatic sending is off." };
}
