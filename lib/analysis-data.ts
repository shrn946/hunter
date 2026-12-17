// Turns saved analysis rows into plain values the pages, the table and the export all share.
import type { SiteAnalysis } from "@prisma/client";
import { PLATFORM_NAMES } from "./contacts";

export type Item = { value: string; page: string };
export type SocialItem = { platform: string; url: string; page: string };
export type Issue = { area: string; priority: "high" | "medium" | "low"; text: string };

const list = <T>(value: unknown): T[] => (Array.isArray(value) ? (value as T[]) : []);
const obj = (value: unknown): Record<string, unknown> => (value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {});
const num = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : null);

export type Row = SiteAnalysis & { client?: { businessName: string } | null };

export function view(row: Row) {
  const design = obj(row.design), perf = obj(row.performance), seo = obj(row.seo);
  const issues = list<Issue>(row.opportunities);
  return {
    id: row.id, url: row.websiteUrl, host: row.host, source: row.source, status: row.status, step: row.step ?? "",
    businessName: row.businessName ?? "", summary: row.summary ?? "", error: row.error ?? "", usedTinyfish: row.usedTinyfish,
    emails: list<Item>(row.emails), phones: list<Item>(row.phones), socials: list<SocialItem>(row.socialLinks),
    contactPages: list<string>(row.contactPages), tech: list<{ name: string; category: string }>(row.techStack),
    score: num(design.score), loadMs: num(perf.loadMs), ttfbMs: num(perf.ttfbMs), requests: num(perf.requests), transferKb: num(perf.transferKb),
    designNotes: list<string>(design.notes), location: typeof design.location === "string" ? design.location : "",
    warnings: list<string>(perf.warnings),
    design, perf, seo, issues, high: issues.filter((i) => i.priority === "high").length,
    clientId: row.clientId, clientName: row.client?.businessName ?? "", applied: row.appliedToLead ?? "",
    createdAt: row.createdAt.toISOString(), finishedAt: row.finishedAt?.toISOString() ?? "", startedAt: row.startedAt?.toISOString() ?? "",
  };
}
export type AnalysisView = ReturnType<typeof view>;

/** What was found: every platform checked, with the link when there is one. */
export function foundSummary(v: Pick<AnalysisView, "emails" | "phones" | "socials">) {
  return {
    email: v.emails.length > 0,
    phone: v.phones.length > 0,
    platforms: PLATFORM_NAMES.map((name) => ({ name, url: v.socials.find((s) => s.platform === name)?.url ?? "" })),
  };
}

const MAIN = ["Website", "Business", "Status", "Email", "Other emails", "Phone", "Other phones", "Facebook", "Instagram", "LinkedIn", "YouTube", "X", "TikTok", "Other social links", "Contact details found", "Technology", "Design score (out of 10)", "Load time (s)", "Requests", "Page size (KB)", "Problems (high)", "Problems (total)", "Top opportunities", "Lead", "Added to lead", "TinyFish used", "Analysed", "Error"];

export function exportRows(rows: AnalysisView[]) {
  const main = rows.map((v) => {
    const social = (name: string) => v.socials.filter((s) => s.platform === name).map((s) => s.url).join("\n");
    const known = new Set(["Facebook", "Instagram", "LinkedIn", "YouTube", "X", "TikTok"]);
    const found = [v.emails.length && "email", v.phones.length && "phone", ...v.socials.map((s) => s.platform)].filter(Boolean);
    return [
      v.url, v.businessName, v.status === "DONE" ? "Done" : v.status === "FAILED" ? "Failed" : v.status === "RUNNING" ? "Running" : "Waiting",
      v.emails[0]?.value ?? "", v.emails.slice(1).map((e) => e.value).join(", "), v.phones[0]?.value ?? "", v.phones.slice(1).map((p) => p.value).join(", "),
      social("Facebook"), social("Instagram"), social("LinkedIn"), social("YouTube"), social("X"), social("TikTok"),
      v.socials.filter((s) => !known.has(s.platform)).map((s) => s.url).join("\n"),
      v.status === "DONE" ? [...new Set(found)].join(", ") || "none" : "",
      v.tech.map((t) => t.name).join(", "), v.score ?? "", v.loadMs != null ? Math.round(v.loadMs / 100) / 10 : "", v.requests ?? "", v.transferKb ?? "",
      v.high, v.issues.length, v.issues.slice(0, 5).map((i) => i.text).join("\n"),
      v.clientName, v.applied, v.usedTinyfish ? "Yes" : "No", v.finishedAt ? v.finishedAt.slice(0, 16).replace("T", " ") : "", v.error,
    ];
  });
  const problems = rows.flatMap((v) => v.issues.map((i) => [v.url, v.businessName, i.area, i.priority, i.text]));
  return { head: MAIN, main, problemsHead: ["Website", "Business", "Area", "Priority", "Problem or opportunity"], problems };
}
