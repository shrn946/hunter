// One business, start to finish: analyse the website, build the demo if asked, then write the proposal.
// Publishing a demo is never automatic: that is a button on the page.
// A Setting row marks each business in progress; the worker moves it on one step at a time.
import type { PrismaClient } from "@prisma/client";
import { urlKey } from "./urls";

export const flowKey = (demoId: string) => `flow:${demoId}`;
export const API_REQUEST = "pending:api";
export type Flow = { email?: "api" | "skip"; demo: boolean; build?: boolean; fresh?: boolean; userId: string; at: string };

const failProposal = async (db: PrismaClient, demoId: string, clientId: string, error: string) => {
  const old = await db.proposal.findFirst({ where: { demoId }, orderBy: { createdAt: "desc" }, select: { id: true } });
  if (old) await db.proposal.update({ where: { id: old.id }, data: { status: "FAILED", error } });
  else await db.proposal.create({ data: { demoId, clientId, status: "FAILED", error } });
};

async function advance(db: PrismaClient, demoId: string, flow: Flow, claude: boolean) {
  const done = () => db.setting.deleteMany({ where: { key: flowKey(demoId) } });
  const demo = await db.demo.findUnique({ where: { id: demoId }, include: { client: true, page: { select: { demoId: true } } } });
  const url = demo?.originalUrl || demo?.client.websiteUrl;
  if (!demo || !url) return void (await done());
  const since = new Date(flow.at);

  // 1. Analysis. A finished one is reused, so a website is not opened twice for nothing.
  const key = urlKey(url);
  const analyses = await db.siteAnalysis.findMany({ where: { host: new URL(url).hostname.replace(/^www\./, "") }, orderBy: { createdAt: "desc" } });
  const analysis = analyses.find((a) => a.clientId === demo.clientId) ?? analyses.find((a) => urlKey(a.websiteUrl) === key);
  // "Analyze" opens the website again; a demo build reuses what was already read.
  const old = !!analysis && analysis.createdAt < since && (analysis.status === "FAILED" || (!!flow.fresh && analysis.status === "DONE"));
  if (!analysis || old) {
    await db.siteAnalysis.create({ data: { websiteUrl: url, host: new URL(url).hostname.replace(/^www\./, "").slice(0, 190), clientId: demo.clientId, withAi: false } });
    return;
  }
  if (analysis.status === "QUEUED" || analysis.status === "RUNNING") return;
  if (flow.email === "skip") return void (await done());
  if (analysis.status === "FAILED") {
    await failProposal(db, demoId, demo.clientId, (/status (403|401|429)/.test(analysis.error ?? "") ? `This website blocks automatic readers (${analysis.error}). Add their email and phone by hand and write the email from the email popup.` : `The website could not be analysed: ${analysis.error ?? ""}`).slice(0, 1000));
    return void (await done());
  }

  if (!claude) {
    if (flow.email === "api") await failProposal(db, demoId, demo.clientId, "Add a Claude API key in Settings to write emails.");
    return void (await done());
  }

  // 2. Demo, only when asked. If it fails the proposal is still written, without a link.
  if (flow.demo) {
    if (demo.buildStatus === "QUEUED" || demo.buildStatus === "BUILDING") return;
    if (flow.build) {
      const issues = (Array.isArray(analysis.opportunities) ? analysis.opportunities : []) as { text: string }[];
      const details = [analysis.summary, issues.length && `Problems on the current site to fix:\n- ${issues.slice(0, 8).map((i) => i.text).join("\n- ")}`].filter(Boolean).join("\n\n");
      await db.demo.update({ where: { id: demoId }, data: { buildStatus: "QUEUED", buildError: null, ...(!demo.siteDetails && { siteDetails: details }) } });
      await db.setting.update({ where: { key: flowKey(demoId) }, data: { value: JSON.stringify({ ...flow, build: false }) } });
      return;
    }
  }

  // Carry the provider on the queued job until the writer records the actual model.
  const model = flow.email === "api" ? API_REQUEST : null;
  const last = await db.proposal.findFirst({ where: { demoId }, orderBy: { createdAt: "desc" }, select: { id: true } });
  if (last) await db.proposal.update({ where: { id: last.id }, data: { model, status: "QUEUED", error: null, approvedAt: null } });
  else await db.proposal.create({ data: { model, demoId, clientId: demo.clientId } });
  await done();
}

export async function advanceFlows(db: PrismaClient, claude = true) {
  const waiting = await db.setting.findMany({ where: { key: { startsWith: "flow:" } } });
  for (const row of waiting) {
    try {
      await advance(db, row.key.slice(5), JSON.parse(row.value) as Flow, claude);
    } catch (e) {
      console.error("workflow:", (e as Error).message.slice(0, 300));
    }
  }
}
