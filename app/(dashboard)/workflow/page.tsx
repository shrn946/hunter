import type { Metadata } from "next";
import { EmptyState, PageBanner, Section } from "@/components/page";
import { Board, type Business } from "@/components/workflow/board";
import { UploadFile } from "@/components/workflow/upload";
import { ServicePicker } from "@/components/service-picker";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { optionsKey, STOPPED, type DemoOptions } from "@/lib/demo-options";
import { installedSkills } from "@/lib/design-skills";
import type { Template } from "@/lib/editor-actions";
import { flowKey, type Flow } from "@/lib/flow";
import { leadKey } from "@/lib/import";
import { lastSentByClient } from "@/lib/last-sent";
import { liveBase } from "@/lib/live";
import { STUDIO } from "@/lib/mode";
import { loadBrand } from "@/lib/brand";
import { composeText } from "@/lib/email-design";
import { splitEmails } from "@/lib/emails";
import { shareLink } from "@/lib/outreach";
import { unsubscribed } from "@/lib/unsubscribe";
import { REMINDER_KEY, savedReminder } from "@/lib/reminder";
import { socialLinks } from "@/lib/social";
import { readSource } from "@/lib/source-file";
import { urlKey } from "@/lib/urls";
import { SERVICES_KEY, savedServices, type Versions, versionsKey } from "@/lib/services";
import { WA, whatsappNumber } from "@/lib/whatsapp";

export const metadata: Metadata = { title: "Clients" };

export default async function WorkflowPage() {
  await requireUser();
  const banner = <PageBanner title="Clients" intro="Upload a file, search it for new leads, then analyze a website or generate a demo." />;
  if (!STUDIO) return <>{banner}<Section><EmptyState title="Local Machine Required" text="The Excel file and the analysis are on your own computer. Run this there; the leads and results show here." /></Section></>;

  const source = readSource();
  const [clients, analyses, settings, lastSent, brand, gone] = await Promise.all([
    db.client.findMany({ include: { demos: { orderBy: { createdAt: "asc" }, include: { page: { select: { updatedAt: true } }, proposals: { orderBy: { createdAt: "desc" }, take: 1 } } } } }),
    db.siteAnalysis.findMany({ orderBy: { createdAt: "asc" }, select: { id: true, websiteUrl: true, status: true, error: true, opportunities: true, step: true, summary: true, emails: true, phones: true, design: true, techStack: true } }),
    db.setting.findMany({ where: { OR: [{ key: { startsWith: "flow:" } }, { key: { startsWith: "uploaded:" } }, { key: { startsWith: "demo-options:" } }, { key: { startsWith: WA } }, { key: { in: ["worker", "templates", REMINDER_KEY, SERVICES_KEY] } }, { key: { startsWith: "versions:" } }] } }),
    lastSentByClient(),
    loadBrand(),
    unsubscribed(),
  ]);
  const byKey = new Map(clients.map((c) => [leadKey(c.businessName, c.websiteUrl, c.phone), c]));
  // The newest reading of each website; a stopped one does not hide a finished one.
  const latest = new Map<string, (typeof analyses)[number]>();
  for (const a of analyses) if (!(a.error === STOPPED && latest.get(urlKey(a.websiteUrl))?.status === "DONE")) latest.set(urlKey(a.websiteUrl), a);
  const setting = (key: string) => settings.find((s) => s.key === key);
  const seen = setting("worker")?.updatedAt;
  const workerOn = !!seen && Date.now() - seen.getTime() < 45_000;

  const stopped = new Set(gone.map((g) => g.email));
  const rows: Business[] = source.rows.map((row) => {
    const client = byKey.get(row.key);
    const demo = client?.demos.find((d) => d.slug) ?? client?.demos[0];
    const proposal = demo?.proposals[0];
    const analysis = row.url ? latest.get(urlKey(row.url)) : undefined;
    const flowRow = demo ? setting(flowKey(demo.id)) : undefined;
    const flow = flowRow ? (JSON.parse(flowRow.value) as Flow) : null;
    const link = demo ? shareLink(demo, setting(`uploaded:${demo.id}`)?.value) : null;
    const analysisState = !analysis ? (flow ? "Queued" : "Pending") : { QUEUED: "Queued", RUNNING: "Analyzing", DONE: "Completed", FAILED: analysis.error === STOPPED ? "Stopped" : "Failed" }[analysis.status];
    const proposalState = flow ? "Queued" : !proposal ? "Pending" : proposal.status === "FAILED" ? (proposal.error === STOPPED ? "Stopped" : "Failed") : proposal.status === "QUEUED" ? "Queued" : proposal.status === "GENERATING" ? "Writing" : "Completed";
    const demoState = demo?.buildStatus === "QUEUED" || flow?.build ? "Queued" : demo?.buildStatus === "BUILDING" ? "Building" : demo?.buildStatus === "FAILED" ? "Failed" : demo?.page ? "Ready" : flow?.demo ? "Queued" : "-";
    const options = demo ? setting(optionsKey(demo.id))?.value : undefined;
    const read = (analysis?.design ?? {}) as { location?: string; services?: string[]; hours?: string; pagesRead?: string[] };
    const values = (json: unknown) => (Array.isArray(json) ? (json as { value?: string; name?: string }[]).map((x) => x.value ?? x.name ?? "").filter(Boolean).join(", ") : "");
    const about = [
      { label: "About the business", value: analysis?.summary ?? "" },
      { label: "Services", value: (read.services ?? []).join(", ") },
      { label: "Location", value: read.location ?? "" },
      { label: "Opening hours", value: read.hours ?? "" },
      { label: "Email addresses", value: values(analysis?.emails) },
      { label: "Phone numbers", value: values(analysis?.phones) },
      { label: "Technology", value: values(analysis?.techStack) },
      { label: "Pages read", value: (read.pagesRead ?? []).join(", ") },
    ].filter((a) => a.value);
    const number = whatsappNumber(client?.phone ?? row.phone, `${client?.location ?? row.location} ${row.url}`);
    const mark = number ? setting(WA + number)?.value : undefined;
    // Your own answer comes first; otherwise a WhatsApp link on their website says they use it.
    const whatsapp = mark === "yes" || mark === "no" ? mark : socialLinks(client?.socialLinks).some((s) => s.name === "WhatsApp") ? "site" : "";
    const written = proposalState === "Completed" && proposal?.body;
    return {
      key: row.key, versions: JSON.parse((proposal && setting(versionsKey(proposal.id))?.value) || "{}") as Versions, inFlow: !!flow, waNumber: number, whatsapp, from: row.from, lastSent: client ? lastSent.get(client.id) : undefined, name: client?.businessName ?? row.businessName, url: row.url, demoId: demo?.id ?? "",
      email: client?.email ?? row.email, phone: client?.phone ?? row.phone, socials: socialLinks(client?.socialLinks),
      analysis: row.url ? analysisState : "-", analysisId: analysis?.id ?? "", proposal: row.url ? proposalState : "-", demo: demoState,
      demoUrl: link ?? (demo?.page ? `/leads/${demo.id}/preview` : ""), published: !!link,
      about, step: analysis?.step ?? "",
      findings: ((Array.isArray(analysis?.opportunities) ? analysis.opportunities : []) as { text: string }[]).slice(0, 8).map((o) => o.text),
      hasPage: !!demo?.page, prompt: demo?.buildPrompt ?? "", options: options ? (JSON.parse(options) as DemoOptions) : null,
      demoError: (demo?.buildError ?? "").slice(0, 300),
      link, unsubscribed: splitEmails(client?.email ?? row.email).filter((e) => stopped.has(e)), body: written ? proposal.body : "",
      subject: written ? proposal.subject : "", text: written ? composeText(proposal.body, link, brand, splitEmails(client?.email ?? row.email)[0], row.url) : "",
      error: proposalState === "Failed" ? (proposal?.error ?? "").slice(0, 200) : "",
    };
  });
  const added = source.rows.filter((r) => !byKey.has(r.key)).length;

  return (
    <>
      {banner}
      <Section>
        <h2 className="mb-3 font-display text-2xl font-bold uppercase text-ink">Upload File</h2>
        <UploadFile files={source.files} />

        <h2 className="mb-2 mt-10 font-display text-2xl font-bold uppercase text-ink">Client list</h2>
        <p className="mb-1 text-sm font-semibold text-ink">{rows.length} clients in your files{added ? `, ${added} not added yet: press Search New Leads` : ""}.</p>
        {source.errors.map((e) => <p key={e} className="mb-1 text-sm font-semibold text-red-700">{e}</p>)}
        <p className={`mb-4 text-sm font-semibold ${workerOn ? "text-ink" : "text-amber-700"}`}>{workerOn ? "Worker: running." : "Worker: not running. Start it with npm run dev, or npm run worker."} Nothing is emailed from this page.</p>
        <ServicePicker saved={savedServices(setting(SERVICES_KEY)?.value)} />
        <Board workerOn={workerOn} brand={brand} reminder={savedReminder(setting(REMINDER_KEY)?.value)} live={liveBase()} rows={rows} skills={installedSkills()} templates={JSON.parse(setting("templates")?.value ?? "[]") as Template[]} />
      </Section>
    </>
  );
}
