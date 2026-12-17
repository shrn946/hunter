import type { Metadata } from "next";
import Link from "next/link";
import { PageBanner, Section } from "@/components/page";
import { Unsubscribed } from "@/components/unsubscribed";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { splitEmails } from "@/lib/emails";
import { DAILY_LIMIT } from "@/lib/outreach";
import { unsubscribed } from "@/lib/unsubscribe";

export const metadata: Metadata = { title: "Dashboard" };

const STAGES = { NEW: "New", DEMO_CREATED: "Demo created", PROPOSAL_READY: "Proposal ready", SENT: "Sent", RESPONDED: "Responded", INTERESTED: "Interested", CONVERTED: "Converted", REJECTED: "Rejected" } as const;

/** Labelled bars on one scale, in one colour: the number is written beside each. */
function Bars({ title, rows, of, note }: { title: string; rows: [string, number][]; of: number; note: string }) {
  return (
    <section className="border-t-4 border-brand bg-white p-5">
      <h2 className="font-display text-lg font-bold uppercase tracking-[0.1em] text-ink">{title}</h2>
      <p className="mb-4 text-xs">{note}</p>
      <dl className="grid gap-2">
        {rows.map(([label, value]) => (
          <div key={label} className="grid grid-cols-[9rem_1fr_3rem] items-center gap-3 text-sm" title={of ? `${label}: ${value} of ${of} (${Math.round((100 * value) / of)}%)` : label}>
            <dt className="text-ink">{label}</dt>
            <dd aria-hidden className="h-3 bg-mist"><div className="h-full rounded-r bg-brand" style={{ width: `${of ? (100 * value) / of : 0}%` }} /></dd>
            <dd className="text-right font-semibold tabular-nums text-ink">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export default async function DashboardPage() {
  await requireUser();
  const week = new Date(Date.now() - 7 * 86_400_000);
  const day = new Date(Date.now() - 86_400_000);
  const [clients, analyzed, analysisFailed, demos, published, proposals, sent, sentToday, failedMail, activity, gone] = await Promise.all([
    db.client.findMany({ select: { businessName: true, status: true, websiteUrl: true, email: true, phone: true, socialLinks: true, createdAt: true } }),
    db.siteAnalysis.findMany({ where: { status: "DONE", clientId: { not: null } }, distinct: ["clientId"], select: { clientId: true } }),
    db.siteAnalysis.count({ where: { status: "FAILED" } }),
    db.demo.count({ where: { page: { isNot: null } } }),
    db.demo.count({ where: { published: true } }),
    db.proposal.count({ where: { status: { in: ["DRAFT", "APPROVED"] } } }),
    db.emailHistory.count({ where: { status: "ACCEPTED" } }),
    db.emailHistory.count({ where: { status: { in: ["SENDING", "ACCEPTED"] }, createdAt: { gte: day } } }),
    db.emailHistory.count({ where: { status: "FAILED" } }),
    db.activityLog.findMany({ orderBy: { createdAt: "desc" }, take: 10 }),
    unsubscribed(),
  ]);
  const total = clients.length;
  const count = (test: (c: (typeof clients)[number]) => unknown) => clients.filter(test).length;
  const tiles = [
    ["Clients", total, `${count((c) => c.createdAt >= week)} added in the last 7 days`],
    ["Demos built", demos, `${published} published`],
    ["Proposals written", proposals, "ready to read"],
    ["Emails sent", sent, `${sentToday} of ${DAILY_LIMIT} in the last 24 hours, ${failedMail} failed`],
    ["Interested", count((c) => c.status === "INTERESTED"), "marked by you"],
    ["Unsubscribed", gone.length, "will not be emailed again"],
    ["Converted", count((c) => c.status === "CONVERTED"), "marked by you"],
  ] as const;

  return (
    <>
      <PageBanner title="Dashboard" intro="Your clients, demos, proposals and email at a glance." />
      <Section>
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {tiles.map(([label, value, note]) => (
            <div key={label} className="border-l-4 border-accent bg-white p-6">
              <dt className="font-display text-sm font-bold uppercase tracking-[0.1em]">{label}</dt>
              <dd className="mt-1 font-display text-5xl font-extrabold text-ink">{value}</dd>
              <dd className="mt-1 text-xs">{note}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <Bars title="What you know" note={`Out of ${total} clients`} of={total} rows={[
            ["Website", count((c) => c.websiteUrl)],
            ["Email address", count((c) => c.email)],
            ["Phone", count((c) => c.phone)],
            ["Social links", count((c) => Array.isArray(c.socialLinks) && c.socialLinks.length)],
            ["Analyzed", analyzed.length],
          ]} />
          <Bars title="Stages" note={`Where each of the ${total} clients stands. ${analysisFailed} website analyses failed.`} of={total} rows={Object.entries(STAGES).map(([key, label]) => [label, count((c) => c.status === key)])} />
        </div>
        <section className="mt-6 border-t-4 border-brand bg-white p-5">
          <h2 className="mb-3 font-display text-lg font-bold uppercase tracking-[0.1em] text-ink">Unsubscribed</h2>
          <Unsubscribed rows={gone.map((g) => ({ ...g, business: clients.find((c) => splitEmails(c.email).includes(g.email))?.businessName ?? "" }))} />
        </section>
        <section className="mt-6 border-t-4 border-brand bg-white p-5">
          <div className="mb-3 flex items-center justify-between gap-4">
            <h2 className="font-display text-lg font-bold uppercase tracking-[0.1em] text-ink">Latest activity</h2>
            <Link href="/activity" className="text-sm font-semibold text-brand underline">All activity</Link>
          </div>
          {activity.length ? (
            <ul className="divide-y divide-mist text-sm">
              {activity.map((a) => {
                const detail = a.detail as { name?: string; businesses?: number } | null;
                return (
                  <li key={a.id} className="flex flex-wrap gap-x-4 py-2">
                    <span className="w-40 tabular-nums text-slate2">{a.createdAt.toISOString().slice(0, 16).replace("T", " ")}</span>
                    <span className="font-semibold text-ink">{a.action}</span>
                    <span>{detail?.name ?? (detail?.businesses ? `${detail.businesses} businesses` : "")}</span>
                  </li>
                );
              })}
            </ul>
          ) : <p className="text-sm">Nothing yet.</p>}
        </section>
      </Section>
    </>
  );
}
