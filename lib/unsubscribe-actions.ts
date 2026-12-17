"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import type { Result } from "@/lib/studio-actions";
import { unsubKey } from "@/lib/unsubscribe";

/** Takes an address off the list, for a mistake or a test. */
export async function allowEmailAction(email: string): Promise<Result> {
  await requireUser();
  await db.setting.deleteMany({ where: { key: unsubKey(z.string().max(190).parse(email)) } });
  revalidatePath("/");
  return { ok: true, message: `${email} can be emailed again.` };
}
