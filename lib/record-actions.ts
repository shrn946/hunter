"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { z } from "zod";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import * as records from "@/lib/records";
import { ClientInput, DemoInput } from "@/lib/validation";

export type FormState = { error: string; values: Record<string, string>; at: number } | undefined;

function read<S extends z.ZodType>(schema: S, form: FormData) {
  const values = Object.fromEntries([...form].filter(([k, v]) => !k.startsWith("$") && typeof v === "string")) as Record<string, string>;
  const parsed = schema.safeParse(values);
  return parsed.success
    ? { data: parsed.data as z.output<S> }
    : { failed: { error: parsed.error.issues[0].message, values, at: Date.now() } };
}

export async function saveClientAction(id: string | null, _: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const { data, failed } = read(ClientInput, form);
  if (!data) return failed;
  const client = await records.saveClient(db, user.id, data, id ?? undefined);
  revalidatePath("/", "layout");
  redirect(`/clients/${client.id}?saved=1`);
}

export async function saveDemoAction(id: string | null, _: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const { data, failed } = read(DemoInput, form);
  if (!data) return failed;
  const demo = await records.saveDemo(db, user.id, data, id ?? undefined);
  revalidatePath("/", "layout");
  redirect(`/leads/${demo.id}?saved=1`);
}

export async function deleteClientAction(id: string) {
  const user = await requireUser();
  await records.deleteClient(db, user.id, id);
  revalidatePath("/", "layout");
  redirect("/clients");
}

export async function deleteDemoAction(id: string) {
  const user = await requireUser();
  await records.deleteDemo(db, user.id, id);
  revalidatePath("/", "layout");
  redirect("/leads");
}
