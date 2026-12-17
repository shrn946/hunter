"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { SERVICES, SERVICES_KEY, savedServices } from "@/lib/services";
import type { Result } from "@/lib/studio-actions";

export async function saveServicesAction(ids: string[]): Promise<Result> {
  await requireUser();
  const list = savedServices(JSON.stringify(z.array(z.string().max(40)).max(20).parse(ids)));
  const value = JSON.stringify(list);
  await db.setting.upsert({ where: { key: SERVICES_KEY }, create: { key: SERVICES_KEY, value }, update: { value } });
  revalidatePath("/leads");
  revalidatePath("/workflow");
  return { ok: true, message: list.length ? `Analyze will write an email for: ${list.map((id) => SERVICES[id]).join(", ")}.` : "Analyze will write one general email." };
}
