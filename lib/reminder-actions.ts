"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { REMINDER_KEY } from "@/lib/reminder";
import type { Result } from "@/lib/studio-actions";

const Input = z.object({ subject: z.string().trim().min(1).max(150), body: z.string().trim().min(1).max(4000) });

/** Saves the reminder text, or with nothing given goes back to the built-in one. Sends nothing. */
export async function saveReminderAction(input: unknown): Promise<Result> {
  await requireUser();
  if (input === null) await db.setting.deleteMany({ where: { key: REMINDER_KEY } });
  else {
    const parsed = Input.safeParse(input);
    if (!parsed.success) return { ok: false, message: "A reminder needs a subject and a message." };
    const value = JSON.stringify(parsed.data);
    await db.setting.upsert({ where: { key: REMINDER_KEY }, create: { key: REMINDER_KEY, value }, update: { value } });
  }
  revalidatePath("/settings");
  return { ok: true, message: input === null ? "Back to the standard reminder." : "Reminder saved." };
}
