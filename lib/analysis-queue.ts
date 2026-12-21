// The worker's side of website analysis: takes the next queued website, analyses it and saves the result.
import type { Prisma, PrismaClient } from "@prisma/client";
import { applyToLead } from "./analysis-apply";
import { analyzeWebsite } from "./site-analysis";

const json = (value: unknown) => value as Prisma.InputJsonValue;

/** Anything left running by a stopped worker goes back in the queue. */
export async function requeueStale(db: PrismaClient) {
  await db.siteAnalysis.updateMany({ where: { status: "RUNNING", updatedAt: { lt: new Date(Date.now() - 10 * 60_000) } }, data: { status: "QUEUED", step: null } });
}

/** Analyses one queued website. Returns its address, "" when another loop took it first, or null when nothing is waiting. */
export async function analyzeNext(db: PrismaClient, model: string): Promise<string | null> {
  const next = await db.siteAnalysis.findFirst({ where: { status: "QUEUED" }, orderBy: { createdAt: "asc" } });
  if (!next) return null;
  // Two loops may look at the same row: only the one that flips it to RUNNING goes on.
  const claim = await db.siteAnalysis.updateMany({ where: { id: next.id, status: "QUEUED" }, data: { status: "RUNNING", startedAt: new Date(), step: "Starting", error: null } });
  if (claim.count === 0) return "";

  const step = (text: string) => void db.siteAnalysis.updateMany({ where: { id: next.id, status: "RUNNING" }, data: { step: text } }).catch(() => {});
  // Pressing Stop changes the status; this notices and closes the browser window.
  const stop = new AbortController();
  const watch = setInterval(() => db.siteAnalysis.findUnique({ where: { id: next.id }, select: { status: true } }).then((a) => a?.status === "RUNNING" || stop.abort()).catch(() => {}), 2000);
  try {
    const r = await analyzeWebsite(next.websiteUrl, { withAi: false, model, onStep: step, signal: stop.signal });
    const saved = await db.siteAnalysis.updateMany({
      where: { id: next.id, status: "RUNNING" },
      data: {
        status: "DONE", step: null, finishedAt: new Date(), error: null, businessName: r.businessName, summary: r.summary, usedTinyfish: r.usedTinyfish,
        emails: json(r.emails), phones: json(r.phones), socialLinks: json(r.socials), contactPages: json(r.contactPages), techStack: json(r.tech),
        design: json({ ...r.design, location: r.location, services: r.services, hours: r.hours, category: r.category, pagesRead: r.pagesRead }), performance: json(r.performance), seo: json(r.seo), opportunities: json(r.opportunities),
      },
    });
    if (saved.count) {
      const row = await db.siteAnalysis.findUnique({ where: { id: next.id } });
      if (row) await applyToLead(db, row).catch(() => "");
    }
  } catch (e) {
    await db.siteAnalysis.updateMany({ where: { id: next.id, status: "RUNNING" }, data: { status: "FAILED", step: null, finishedAt: new Date(), error: (e as Error).message.slice(0, 500) } });
  } finally {
    clearInterval(watch);
  }
  return next.websiteUrl;
}
