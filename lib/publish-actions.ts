"use server";

import { requireUser } from "@/lib/auth";
import { pushState, startPush, summary, type PushState, type Summary } from "@/lib/publish";
import { STUDIO } from "@/lib/mode";

// The summary runs git and counts rows, so it is kept for 30 seconds (a push clears it).
let cached: { at: number; value: Summary } | null = null;

export async function pushSummaryAction(fresh = false): Promise<Summary | null> {
  await requireUser();
  if (!STUDIO) return null;
  if (!fresh && cached && Date.now() - cached.at < 30_000) return { ...cached.value, last: pushState() };
  const value = await summary();
  cached = { at: Date.now(), value };
  return value;
}

export async function pushStartAction(message: string): Promise<{ ok: boolean; message: string }> {
  await requireUser();
  cached = null;
  return startPush(message);
}

export async function pushStatusAction(): Promise<PushState | null> {
  await requireUser();
  return pushState() ?? null;
}
