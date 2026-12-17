"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { SIGNATURE_KEY } from "@/lib/brand";
import { db } from "@/lib/db";
import type { Result } from "@/lib/studio-actions";

const line = z.string().trim().max(150);
const Input = z.object({ name: line, role: line, phone: line, address: line });

export async function saveSignatureAction(input: unknown): Promise<Result> {
  await requireUser();
  const value = JSON.stringify(Input.parse(input));
  await db.setting.upsert({ where: { key: SIGNATURE_KEY }, create: { key: SIGNATURE_KEY, value }, update: { value } });
  revalidatePath("/settings");
  return { ok: true, message: "Signature saved." };
}
