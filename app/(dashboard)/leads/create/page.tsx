import type { Metadata } from "next";
import Link from "next/link";
import { PageBanner, Section } from "@/components/page";
import { AddProject } from "@/components/studio/add-project";
import { Generation } from "@/components/studio/generate";
import { Review, Upload } from "@/components/studio/import";
import { Outreach, type Mail } from "@/components/studio/outreach";
import { Projects, type Project } from "@/components/studio/projects";
import { Refresh } from "@/components/studio/shared";
import { panel, table } from "@/components/studio/styles";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { checkRows } from "@/lib/import";
import type { Template } from "@/lib/editor-actions";
import { liveBase, sharedDb } from "@/lib/live";
import { mailReady } from "@/lib/mailer";
import { canGenerate, kickOnline } from "@/lib/online";
import { loadBrand } from "@/lib/brand";
import { composeText } from "@/lib/email-design";
import { splitEmails } from "@/lib/emails";
import { publicDemoUrl } from "@/lib/outreach";

export const metadata: Metadata = { title: "Create lead" };

const TABS = [["projects", "Leads"], ["import", "Add Client"], ["websites", "Imported Websites"], ["demos", "Demo Generation"], ["proposals", "Proposal Generation"], ["emails", "Email Management"]] as const;

export default async function CreateDemoPage({ searchParams }: { searchParams: Promise<{ tab?: string; client?: string }> }) {
  await requireUser();
  const params = await searchParams;
  const tab = TABS.find(([key]) => key === params.tab)?.[0] ?? (params.client ? "import" : "projects");

  const [rows, demos, history, sentCount, client, settings] = await Promise.all([
    db.importRow.findMany({ orderBy: [{ createdAt: "asc" }, { id: "asc" }] }),
    db.demo.findMany({
      where: { slug: { not: null } },
      include: {
        client: { select: { businessName: true, email: true, phone: true, websiteUrl: true } },
        page: { select: { updatedAt: true } },
        proposals: { orderBy: { createdAt: "asc" }, take: 1, include: { emails: { orderBy: { createdAt: "desc" }, take: 1 } } },
      },
      orderBy: { createdAt: "asc" },
      take: 1000,
    }),
    db.emailHistory.findMany({ orderBy: { createdAt: "desc" }, take: 100, include: { client: { select: { businessName: true } } } }),
    db.emailHistory.count({ where: { status: "ACCEPTED" } }),
    params.client ? db.client.findUnique({ where: { id: params.client }, select: { id: true, businessName: true, websiteUrl: true, email: true } }) : null,
    db.setting.findMany(),
  ]);
  const setting = (key: string) => settings.find((s) => s.key === key);
  const paused = setting("paused")?.value === "1";
  const seen = setting("worker")?.updatedAt;
  const workerOn = !!seen && Date.now() - seen.getTime() < 45_000;

  const templates: Template[] = JSON.parse(setting("templates")?.value ?? "[]");
  const model = setting("model")?.value ?? process.env.CLAUDE_MODEL ?? "claude-opus-5-5";
  const uploadState = (d: (typeof demos)[number]) => {
    if (sharedDb()) return d.published && d.demoUrl?.startsWith(`${liveBase()}/d/`) ? "current" : "none";
    const at = setting(`uploaded:${d.id}`)?.value;
    return !at ? "none" : (d.page?.updatedAt.getTime() ?? 0) > Number(at) ? "changed" : "current";
  };
  /** The address a client can open: this app when hosted, or the live copy once uploaded. */
  const linkFor = (d: (typeof demos)[number]) => publicDemoUrl(d.slug!) ?? (liveBase() && d.demoUrl?.startsWith(`${liveBase()}/d/`) ? d.demoUrl : null);

  const generate = await canGenerate();
  if (generate) kickOnline();
  const brand = await loadBrand();
  const mails: Mail[] = demos.filter((d) => d.page).map((d) => {
    const p = d.proposals[0];
    const last = p?.emails[0];
    // Only a send made after the latest approval counts: an edited email is a new draft.
    const current = last && p.approvedAt && last.createdAt >= p.approvedAt ? last : undefined;
    const stage = !p?.body ? null : current?.status === "ACCEPTED" ? "Sent" : current?.status === "SENDING" ? "Sending" : current?.status === "FAILED" ? "Failed" : p.status === "APPROVED" ? "Ready" : "Draft";
    return {
      demoId: d.id, business: d.client.businessName, to: d.client.email,
      id: p?.id ?? null, status: p?.status ?? "", subject: p?.subject ?? "", body: p?.body ?? "",
      error: p?.status === "FAILED" ? p.error : stage === "Failed" ? (current?.error ?? null) : null,
      preview: p?.body ? composeText(p.body, linkFor(d) ?? "(demo link: added when you approve)", brand, splitEmails(d.client.email)[0], d.client.websiteUrl) : "",
      stage,
    };
  });

  const projects: Project[] = demos.map((d) => {
    const p = d.proposals[0];
    const last = p?.emails[0];
    const link = publicDemoUrl(d.slug!) ?? (liveBase() ? `${liveBase()}/d/${d.slug}` : null);
    return {
      id: d.id, clientId: d.clientId, business: d.client.businessName, url: d.originalUrl, email: d.client.email ?? "", phone: d.client.phone ?? "", status: d.buildStatus, error: d.buildError,
      built: !!d.page, version: d.page?.updatedAt.getTime() ?? 0,
      proposal: p ? { id: p.id, status: p.status, subject: p.subject, body: p.body, error: p.error } : null,
      sent: last?.status === "ACCEPTED" ? last.createdAt.toISOString().slice(0, 10) : null,
      sending: last?.status === "SENDING",
      sendError: last?.status === "FAILED" ? last.error : null,
      footer: composeText("", link, brand),
    };
  }).reverse();

  const counts = [
    ["Leads", demos.length],
    ["Demos created", demos.filter((d) => d.page).length],
    ["Proposals generated", mails.filter((m) => m.body).length],
    ["Emails ready", mails.filter((m) => m.stage === "Ready").length],
    ["Emails sent", sentCount],
  ] as const;
  const busy = demos.some((d) => d.buildStatus === "QUEUED" || d.buildStatus === "BUILDING") || mails.some((m) => m.status === "QUEUED" || m.status === "GENERATING");

  return (
    <>
      <PageBanner title="Create lead" intro="Add a client from their website, with or without a demo, then write to them." />
      <Section>
        <Refresh active={busy} />
        <dl className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-5">
          {counts.map(([label, value]) => (
            <div key={label} className="border-l-4 border-accent bg-white px-4 py-3">
              <dt className="font-display text-xs font-bold uppercase tracking-[0.1em]">{label}</dt>
              <dd className="font-display text-3xl font-extrabold text-ink">{value}</dd>
            </div>
          ))}
        </dl>
        <p className={`mb-6 text-sm font-semibold ${workerOn ? "text-ink" : "text-amber-700"}`}>
          {workerOn ? "Claude worker: running." : generate
            ? "Claude worker: not running. Demos and proposals wait until it starts: restart npm run dev, or run npm run worker."
            : "Your computer is not running Claude. New proposals wait until you start npm run dev there."}
        </p>
        <nav aria-label="Workflow steps" className="mb-6 flex gap-1 overflow-x-auto border-b border-slate2/30">
          {TABS.map(([key, label]) => (
            <Link key={key} href={`/leads/create?tab=${key}`} aria-current={tab === key ? "page" : undefined}
              className={`whitespace-nowrap border-b-4 px-4 py-2 font-display font-bold uppercase tracking-[0.08em] ${tab === key ? "border-brand text-ink" : "border-transparent hover:text-brand"}`}>
              {label}{key === "websites" && rows.length ? ` (${rows.length})` : ""}
            </Link>
          ))}
        </nav>

        {tab === "projects" && <Projects projects={projects} studio={generate} paused={paused} mailReady={mailReady()} />}
        {tab === "import" && (
          <div className="grid gap-8">
            <AddProject studio={generate} templates={templates} start={client ? { clientId: client.id, businessName: client.businessName, websiteUrl: client.websiteUrl ?? "", email: client.email ?? "" } : undefined} />
            <details>
              <summary className="cursor-pointer text-sm font-semibold text-brand">Import many from an Excel or CSV file</summary>
              <div className="mt-4"><Upload /></div>
            </details>
          </div>
        )}
        {tab === "websites" && <Review rows={await checkRows(db, rows.map(({ createdAt: _, ...r }) => r))} />}
        {tab === "demos" && (
          <Generation studio={generate} paused={paused} templates={templates} model={model} sites={demos.map((d) => ({
            email: d.client.email ?? "", prompt: d.buildPrompt ?? "", details: d.siteDetails ?? "", upload: uploadState(d), link: linkFor(d),
            id: d.id, business: d.client.businessName, url: d.originalUrl, slug: d.slug!, status: d.buildStatus, error: d.buildError,
            published: d.published, built: !!d.page, version: d.page?.updatedAt.getTime() ?? 0, proposal: d.proposals[0]?.id ?? null,
          }))} />
        )}
        {tab === "proposals" && <Outreach key="p" mode="proposals" mails={mails} mailReady={mailReady()} />}
        {tab === "emails" && (
          <>
            <Outreach key="e" mode="emails" mails={mails} mailReady={mailReady()} />
            <h2 className="mb-3 mt-10 text-2xl font-bold tracking-wide text-ink">Sending history</h2>
            <div className={panel}>
              <table className={table}>
                <thead><tr><th>When (UTC)</th><th>Business</th><th>Recipient</th><th>Subject</th><th>Result</th></tr></thead>
                <tbody>
                  {history.length === 0 && <tr><td colSpan={5}>Nothing sent yet.</td></tr>}
                  {history.map((h) => (
                    <tr key={h.id}>
                      <td>{h.createdAt.toISOString().slice(0, 16).replace("T", " ")}</td>
                      <td>{h.client.businessName}</td>
                      <td>{h.recipient}</td>
                      <td>{h.subject}</td>
                      <td>{h.status === "ACCEPTED" ? "Sent (accepted by the mail server)" : h.status === "FAILED" ? `Failed: ${h.error}` : "Sending"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Section>
    </>
  );
}
