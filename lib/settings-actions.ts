"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getKey, KEYS, loadKeys, managedByEnv, setKey, type KeyName } from "@/lib/keys";

export type Result = { ok: boolean; message: string };

const Name = z.enum(Object.keys(KEYS) as [KeyName]);

export async function saveKeyAction(name: string, value: string): Promise<Result> {
  await requireUser();
  const key = Name.parse(name);
  if (managedByEnv(key)) return { ok: false, message: "Update this key in the server environment or .env." };
  const text = z.string().trim().min(8).max(300).regex(/^\S+$/).safeParse(value);
  if (!text.success) return { ok: false, message: "That does not look like a key. Paste it without spaces." };
  await setKey(db, key, text.data);
  revalidatePath("/", "layout");
  return { ok: true, message: `${KEYS[key].label} saved.` };
}

export async function removeKeyAction(name: string): Promise<Result> {
  await requireUser();
  const key = Name.parse(name);
  if (managedByEnv(key)) return { ok: false, message: "This key is managed in the server environment or .env." };
  await setKey(db, key, "");
  revalidatePath("/", "layout");
  return { ok: true, message: `${KEYS[key].label} removed.` };
}

/** Asks the service whether it accepts the key. None of these calls costs anything. */
export async function testKeyAction(name: string): Promise<Result> {
  await requireUser();
  const key = Name.parse(name);
  await loadKeys(db);
  const value = getKey(key);
  if (!value) return { ok: false, message: "No key to test yet." };
  try {
    const signal = AbortSignal.timeout(30_000);
    const res = key === "SERPAPI_API_KEY" ? await fetch(`https://serpapi.com/account.json?api_key=${encodeURIComponent(value)}`, { signal })
      : key === "CONTACTOUT_API_KEY" ? await fetch("https://api.contactout.com/v1/stats", { headers: { token: value, accept: "application/json" }, signal })
      : key === "TINYFISH_API_KEY" ? await fetch("https://api.search.tinyfish.ai?query=test", { headers: { "X-API-Key": value }, signal })
        : await fetch("https://api.anthropic.com/v1/models", { headers: { "x-api-key": value, "anthropic-version": "2023-06-01" }, signal });
    return res.ok ? { ok: true, message: `${KEYS[key].label} works.` } : { ok: false, message: `${KEYS[key].label} was refused (status ${res.status}).` };
  } catch {
    return { ok: false, message: "The service could not be reached." };
  }
}
