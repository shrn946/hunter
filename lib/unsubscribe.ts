// People who asked for no more email. One Setting row each, so the live site and this computer share the list.
import { db } from "./db";

export const UNSUB = "unsub:";
export const unsubKey = (email: string) => UNSUB + email.trim().toLowerCase();

export async function isUnsubscribed(email: string) {
  return !!(await db.setting.findUnique({ where: { key: unsubKey(email) } }));
}

/** Newest first. */
export async function unsubscribed() {
  const rows = await db.setting.findMany({ where: { key: { startsWith: UNSUB } } });
  return rows.map((r) => ({ email: r.key.slice(UNSUB.length), at: r.value })).sort((a, b) => b.at.localeCompare(a.at));
}
