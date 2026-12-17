"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { applyToLead } from "@/lib/analysis-apply";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { flowKey, type Flow } from "@/lib/flow";
import { canGenerate, kickOnline } from "@/lib/online";
import { toUrl, urlKey } from "@/lib/urls";

export type Result = { ok: boolean; message: string };

const MAX_BATCH = 300;
const Ids = z.array(z.string().min(1).max(40)).min(1).max(500);

/** Queues websites for the worker on this computer. Nothing is opened here: the browser runs in the worker. */
async function queue(urls: string[], source: "SINGLE" | "BATCH", withAi: boolean, clientId?: string): Promise<Result> {
  const user = await requireUser();
  if (!(await canGenerate())) return { ok: false, message: "Local Machine Required: websites are analysed on your own computer. You can still view and export the results here." };

  let invalid = 0;
  const wanted = new Map<string, string>();
  for (const raw of urls.slice(0, 2000)) {
    const url = toUrl(String(raw));
    if (!url) {
      if (String(raw).trim()) invalid++;
      continue;
    }
    const key = urlKey(url);
    if (key && !wanted.has(key)) wanted.set(key, url);
  }
  if (!wanted.size) return { ok: false, message: invalid ? "None of those are valid website addresses." : "Add at least one website address." };
  if (wanted.size > MAX_BATCH) return { ok: false, message: `Up to ${MAX_BATCH} websites at a time. This list has ${wanted.size}.` };

  // A website already waiting or running is not queued twice.
  const active = await db.siteAnalysis.findMany({ where: { status: { in: ["QUEUED", "RUNNING"] } }, select: { websiteUrl: true } });
  const busy = new Set(active.map((a) => urlKey(a.websiteUrl)));
  const clients = clientId ? [] : await db.client.findMany({ where: { websiteUrl: { not: null } }, select: { id: true, websiteUrl: true } });
  const byKey = new Map(clients.map((c) => [urlKey(c.websiteUrl ?? ""), c.id]));

  const batchId = source === "BATCH" ? randomUUID() : null;
  const fresh = [...wanted].filter(([key]) => !busy.has(key));
  if (!fresh.length) return { ok: false, message: "Those websites are already waiting to be analysed." };
  await db.siteAnalysis.createMany({
    data: fresh.map(([key, url]) => ({
      websiteUrl: url.slice(0, 500), host: new URL(url).hostname.replace(/^www\./, "").slice(0, 190), source, batchId, withAi, clientId: clientId ?? byKey.get(key) ?? null,
    })),
  });
  await db.activityLog.create({ data: { userId: user.id, clientId: clientId ?? null, action: "analysis queued", detail: { websites: fresh.length, source } } });
  revalidatePath("/analysis");
  kickOnline();
  const notes = [invalid && `${invalid} not valid`, wanted.size - fresh.length && `${wanted.size - fresh.length} already waiting`].filter(Boolean);
  return { ok: true, message: `Queued ${fresh.length} website${fresh.length > 1 ? "s" : ""}.${notes.length ? ` Skipped: ${notes.join(", ")}.` : ""} The worker opens them one after another; the table updates as it goes.` };
}

export async function analyzeSingleAction(address: string, withAi: boolean): Promise<Result> {
  return queue([String(address ?? "").slice(0, 600)], "SINGLE", !!withAi);
}

export async function analyzeBatchAction(addresses: string[], withAi: boolean): Promise<Result> {
  if (!Array.isArray(addresses)) return { ok: false, message: "No websites to analyse." };
  return queue(addresses.map((a) => String(a).slice(0, 600)), "BATCH", !!withAi);
}

/** The Leads table's button: analyse a lead's website, save the result against it, then write its email. */
export async function analyzeLeadAction(clientId: string): Promise<Result> {
  const user = await requireUser();
  const client = await db.client.findUnique({ where: { id: z.string().min(1).max(40).parse(clientId) }, select: { id: true, websiteUrl: true, demos: { orderBy: { createdAt: "asc" }, select: { id: true, slug: true } } } });
  if (!client?.websiteUrl) return { ok: false, message: "This lead has no website to analyse." };
  const demo = client.demos.find((d) => d.slug) ?? client.demos[0];
  if (!demo) return queue([client.websiteUrl], "SINGLE", true, client.id);
  if (!(await canGenerate())) return { ok: false, message: "Local Machine Required: websites are analysed on your own computer." };
  const value = JSON.stringify({ demo: false, fresh: true, userId: user.id, at: new Date().toISOString() } satisfies Flow);
  await db.setting.upsert({ where: { key: flowKey(demo.id) }, create: { key: flowKey(demo.id), value }, update: { value } });
  await db.activityLog.create({ data: { userId: user.id, clientId: client.id, action: "proposals requested", detail: { businesses: 1 } } });
  revalidatePath("/leads");
  kickOnline();
  return { ok: true, message: "Analyzing the website, then writing the email. Open the envelope when it is done." };
}

export async function retryAnalysisAction(ids: string[]): Promise<Result> {
  await requireUser();
  if (!(await canGenerate())) return { ok: false, message: "Local Machine Required." };
  const parsed = Ids.safeParse(ids);
  if (!parsed.success) return { ok: false, message: "Select at least one website." };
  const { count } = await db.siteAnalysis.updateMany({ where: { id: { in: parsed.data }, status: { in: ["DONE", "FAILED"] } }, data: { status: "QUEUED", step: null, error: null, finishedAt: null } });
  kickOnline();
  revalidatePath("/analysis");
  return count ? { ok: true, message: `${count} website${count > 1 ? "s" : ""} queued again.` } : { ok: false, message: "Only finished or failed analyses can be run again." };
}

export async function deleteAnalysisAction(ids: string[]): Promise<Result> {
  await requireUser();
  const parsed = Ids.safeParse(ids);
  if (!parsed.success) return { ok: false, message: "Select at least one website." };
  const { count } = await db.siteAnalysis.deleteMany({ where: { id: { in: parsed.data } } });
  revalidatePath("/analysis");
  return { ok: true, message: `${count} analys${count === 1 ? "is" : "es"} removed.` };
}

/** Puts found email, phone and social links on the matching lead, blanks only. */
export async function applyAnalysisAction(id: string): Promise<Result> {
  await requireUser();
  const row = await db.siteAnalysis.findUnique({ where: { id: z.string().min(1).max(40).parse(id) } });
  if (!row || row.status !== "DONE") return { ok: false, message: "That analysis is not finished." };
  const added = await applyToLead(db, row);
  revalidatePath("/analysis");
  revalidatePath("/leads");
  const fresh = await db.siteAnalysis.findUnique({ where: { id: row.id }, select: { clientId: true } });
  return fresh?.clientId ? { ok: true, message: added ? `Added to the lead: ${added}.` : "The lead already had these details." } : { ok: false, message: "No lead has this website, so there is nothing to update." };
}
