"use server";

import { z } from "zod";
import { db } from "@/lib/db";
import { UNSUB, unsubKey } from "@/lib/unsubscribe";

export type State = { done: boolean; message: string } | undefined;

// Open to anyone, so it does one thing only: add an address to the do-not-email list.
export async function unsubscribeAction(_: State, form: FormData): Promise<State> {
  const input = z.email().max(180).safeParse(String(form.get("email") ?? "").trim());
  if (!input.success) return { done: false, message: "Enter a valid email address." };
  // A limit, so a script cannot fill the database.
  const today = await db.setting.count({ where: { key: { startsWith: UNSUB }, updatedAt: { gte: new Date(Date.now() - 86_400_000) } } });
  if (today >= 200) return { done: false, message: "This cannot be done right now. Please reply to the email instead." };
  const key = unsubKey(input.data);
  await db.setting.upsert({ where: { key }, create: { key, value: new Date().toISOString() }, update: {} });
  // The same answer for any address, so the page does not show who is on a list.
  return { done: true, message: `${input.data.toLowerCase()} is unsubscribed. We will not email you again.` };
}
