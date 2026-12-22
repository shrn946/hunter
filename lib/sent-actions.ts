"use server";

import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

export type SentRow = { id: string; to: string; website: string; name: string; subject: string; at: string; status: "SENDING" | "ACCEPTED" | "FAILED"; error: string | null };

/** The latest emails sent (or tried), newest first, with how many went in the last 24 hours. */
export async function sentHistoryAction(): Promise<{ rows: SentRow[]; day: number }> {
  await requireUser();
  const [list, day] = await Promise.all([
    db.emailHistory.findMany({ orderBy: { createdAt: "desc" }, take: 200, include: { client: { select: { businessName: true, websiteUrl: true } } } }),
    db.emailHistory.count({ where: { createdAt: { gte: new Date(Date.now() - 24 * 60 * 60_000) } } }),
  ]);
  return { day, rows: list.map((r) => ({ id: r.id, to: r.recipient, website: r.client.websiteUrl ?? "", name: r.client.businessName, subject: r.subject, at: r.createdAt.toISOString(), status: r.status, error: r.error })) };
}
