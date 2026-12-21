"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import type { Result } from "@/lib/studio-actions";
import { WA } from "@/lib/whatsapp";

/** Records what you saw when you opened the number; "" forgets it. */
export async function markWhatsAppAction(number: string, answer: string): Promise<Result> {
  await requireUser();
  const key = WA + z.string().regex(/^\d{8,15}$/).parse(number);
  const value = z.enum(["yes", "no", ""]).parse(answer);
  if (value) await db.setting.upsert({ where: { key }, create: { key, value }, update: { value } });
  else await db.setting.deleteMany({ where: { key } });
  revalidatePath("/workflow"); revalidatePath("/search");
  return { ok: true, message: value ? `+${number} marked ${value === "yes" ? "on" : "not on"} WhatsApp.` : `+${number} is unchecked again.` };
}
