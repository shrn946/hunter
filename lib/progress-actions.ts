"use server";

import { requireUser } from "@/lib/auth";
import { claudeMode } from "@/lib/claude-mode";
import { db } from "@/lib/db";
import { STOPPED } from "@/lib/demo-options";
import { getKey, loadKeys } from "@/lib/keys";
import { urlKey } from "@/lib/urls";

export type Live = { url: string; stage: 0 | 1 | 2 | 3; step: string; error: string; stopped: boolean; email: boolean; phone: boolean; problems: number; usedTinyfish: boolean };
export type LiveReply = { items: Live[]; tinyfish: boolean; model: string; api: boolean };

/** A light look at the work started in the last `elapsed` ms, so the popup does not reload the whole Clients page every second. */
export async function liveProgressAction(urls: string[], elapsed: number, draft: boolean): Promise<LiveReply> {
  await requireUser();
  await loadKeys(db);
  const mode = await claudeMode(db);
  const list = urls.filter(Boolean).slice(0, 100);
  // The server's own clock, so a browser clock that is off cannot hide the results. The margin covers the time the click itself took.
  const from = new Date(Date.now() - Math.max(0, elapsed) - 20_000);
  const items = await Promise.all(list.map(async (url): Promise<Live> => {
    const host = urlKey(url).split("/")[0];
    const base = { url, step: "", error: "", stopped: false, email: false, phone: false, problems: 0, usedTinyfish: false };
    if (!host) return { ...base, stage: 3 };
    const analysis = (await db.siteAnalysis.findMany({ where: { websiteUrl: { contains: host } }, orderBy: { createdAt: "desc" }, take: 5 })).find((a) => urlKey(a.websiteUrl) === urlKey(url));
    if (!analysis || analysis.createdAt < from) return { ...base, stage: 0 };
    if (analysis.status === "QUEUED") return { ...base, stage: 0 };
    if (analysis.status === "RUNNING") return { ...base, stage: 1, step: analysis.step ?? "" };
    const done = { ...base, email: JSON.stringify(analysis.emails ?? []).length > 4, phone: JSON.stringify(analysis.phones ?? []).length > 4, problems: Array.isArray(analysis.opportunities) ? analysis.opportunities.length : 0, usedTinyfish: analysis.usedTinyfish };
    if (analysis.status === "FAILED") return { ...done, stage: 3, error: analysis.error === STOPPED ? "" : analysis.error ?? "The website could not be analyzed.", stopped: analysis.error === STOPPED };
    if (!draft) return { ...done, stage: 3 };
    const proposal = await db.proposal.findFirst({ where: { client: { websiteUrl: { contains: host } } }, orderBy: { updatedAt: "desc" } });
    if (!proposal || proposal.updatedAt < from || proposal.status === "QUEUED" || proposal.status === "GENERATING") return { ...done, stage: 2 };
    if (proposal.status === "FAILED") return { ...done, stage: 3, error: proposal.error === STOPPED ? "" : proposal.error ?? "The email could not be written.", stopped: proposal.error === STOPPED };
    return { ...done, stage: 3 };
  }));
  return { items, tinyfish: !!getKey("TINYFISH_API_KEY"), model: mode.emailModel, api: true };
}
