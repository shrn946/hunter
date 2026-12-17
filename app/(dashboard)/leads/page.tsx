import type { Metadata } from "next";
import Link from "next/link";
import { Prisma } from "@prisma/client";
import { DemoList } from "@/components/demo-list";
import { ServicePicker } from "@/components/service-picker";
import { TestEmailForm } from "@/components/test-email-form";
import { EmptyState, PageBanner, Section } from "@/components/page";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { CLIENT_STATUS } from "@/lib/labels";
import { lastSentByClient } from "@/lib/last-sent";
import { mailFrom } from "@/lib/mailer";
import { canGenerate, kickOnline } from "@/lib/online";
import { loadBrand } from "@/lib/brand";
import { splitEmails } from "@/lib/emails";
import { shareLink } from "@/lib/outreach";
import { type Schedule, scheduleKey } from "@/lib/schedule";
import { unsubscribed } from "@/lib/unsubscribe";
import { REMINDER_KEY, savedReminder } from "@/lib/reminder";
import { socialLinks } from "@/lib/social";
import { flowKey } from "@/lib/flow";
import { SERVICES_KEY, savedServices, type Versions, versionsKey } from "@/lib/services";

export const metadata: Metadata = { title: "Leads" };

const pick = <T extends string>(value: unknown, allowed: readonly T[]) => allowed.find((a) => a === value) ?? "";

export default async function LeadsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireUser();
  const params = await searchParams;
  const q = String(params.q ?? "").trim().slice(0, 100);
  const demo = pick(params.demo, ["with", "without"] as const);
  const email = pick(params.email, ["with", "without"] as const);
  const social = pick(params.social, ["with", "without"] as const);

  const and: Prisma.DemoWhereInput[] = [];
  if (demo) and.push({ page: demo === "with" ? { isNot: null } : { is: null } });
  if (email) and.push({ client: { email: email === "with" ? { not: null } : null } });
  if (social) and.push(social === "with" ? { client: { socialLinks: { not: [] } } } : { client: { OR: [{ socialLinks: { equals: [] } }, { socialLinks: { equals: Prisma.DbNull } }] } });
  if (q) {
    const has = { contains: q };
    and.push({ OR: [{ title: has }, { demoUrl: has }, { originalUrl: has }, { client: { OR: [{ businessName: has }, { email: has }, { phone: has }, { location: has }, { websiteUrl: has }] } }] });
  }

  const [total, demos] = await Promise.all([
    db.demo.count(),
    db.demo.findMany({
      where: and.length ? { AND: and } : undefined,
      include: { client: { select: { id: true, businessName: true, email: true, phone: true, location: true, websiteUrl: true, socialLinks: true, status: true } }, page: { select: { updatedAt: true } } },
      orderBy: { updatedAt: "desc" },
      take: 500,
    }),
  ]);
  const uploads = await db.setting.findMany({ where: { key: { in: demos.map((d) => `uploaded:${d.id}`) } } });
  const [lastSent, reminderRow, brand, gone] = await Promise.all([lastSentByClient(), db.setting.findUnique({ where: { key: REMINDER_KEY } }), loadBrand(), unsubscribed()]);
  const stopped = new Set(gone.map((g) => g.email));
  const [planned, proposals] = await Promise.all([
    db.setting.findMany({ where: { key: { in: demos.map((d) => scheduleKey(d.id)) } } }),
    // The newest written proposal of each lead, to start a scheduled email with.
    db.proposal.findMany({ where: { demoId: { in: demos.map((d) => d.id) }, body: { not: "" } }, orderBy: { updatedAt: "desc" }, select: { id: true, demoId: true, subject: true, body: true } }),
  ]);
  // Leads being analyzed or having their email written.
  const [flows, unwritten, services, written] = await Promise.all([
    db.setting.findMany({ where: { key: { in: demos.map((d) => flowKey(d.id)) } }, select: { key: true } }),
    db.proposal.findMany({ where: { demoId: { in: demos.map((d) => d.id) }, status: { in: ["QUEUED", "GENERATING"] } }, select: { demoId: true } }),
    db.setting.findUnique({ where: { key: SERVICES_KEY } }),
    db.setting.findMany({ where: { key: { in: proposals.map((p) => versionsKey(p.id)) } } }),
  ]);
  const writingNow = new Set([...unwritten.map((p) => p.demoId), ...demos.filter((d) => flows.some((f) => f.key === flowKey(d.id))).map((d) => d.id)]);
  const schedules = new Map(planned.map((p) => [p.key, JSON.parse(p.value) as Schedule]));
  const rows = demos.map((d) => {
    const link = shareLink(d, uploads.find((s) => s.key === `uploaded:${d.id}`)?.value);
    return {
      id: d.id, title: d.title, business: d.client.businessName, clientId: d.client.id, email: d.client.email ?? "", phone: d.client.phone ?? "",
      location: d.client.location ?? "", website: d.client.websiteUrl ?? d.originalUrl, socials: socialLinks(d.client.socialLinks), stage: CLIENT_STATUS[d.client.status],
      url: d.demoUrl, generated: !!d.slug, status: d.buildStatus, built: !!d.page, error: d.buildError, link, unsubscribed: splitEmails(d.client.email).filter((e) => stopped.has(e)),
      writingEmail: writingNow.has(d.id), lastSent: lastSent.get(d.client.id), schedule: schedules.get(scheduleKey(d.id)),
      written: proposals.find((p) => p.demoId === d.id),
      versions: JSON.parse(written.find((v) => v.key === versionsKey(proposals.find((p) => p.demoId === d.id)?.id ?? ""))?.value ?? "{}") as Versions,
    };
  });
  const filtered = !!(q || demo || email || social);
  const generate = await canGenerate();
  // The table asks again every few seconds while something is waiting, which also restarts work after a site restart.
  if (generate && rows.some((r) => r.status === "QUEUED" || r.status === "BUILDING" || r.writingEmail)) kickOnline();
  const select = "field max-w-44";

  return (
    <>
      <PageBanner title="Leads" intro="Every business you are approaching: contact details, social links and demo status." />
      <Section>
        <div className="mb-6 flex flex-wrap gap-4">
          <Link href="/leads/create" className="btn">Create lead</Link>
          <Link href="/leads/new" className="self-center text-sm font-semibold text-brand underline">Add an existing demo</Link>
        </div>
        <details className="mb-6">
          <summary className="cursor-pointer text-sm font-semibold text-brand underline">Email tester</summary>
          <p className="my-3 text-sm text-ink">Sends one email to any address you type, to check that delivery works. No daily limit, nothing is saved to a lead.</p>
          <TestEmailForm to={user.email} from={mailFrom()} />
        </details>
        <form action="/leads" className="mb-4 flex flex-wrap gap-3">
          <input name="q" defaultValue={q} placeholder="Search name, phone, email, website" aria-label="Search" className="field max-w-sm" />
          <select name="demo" defaultValue={demo} aria-label="Demo" className={select}>
            <option value="">Any demo</option><option value="with">With a demo</option><option value="without">No demo</option>
          </select>
          <select name="email" defaultValue={email} aria-label="Email" className={select}>
            <option value="">Any email</option><option value="with">Has an email</option><option value="without">No email</option>
          </select>
          <select name="social" defaultValue={social} aria-label="Social links" className={select}>
            <option value="">Any social links</option><option value="with">Has social links</option><option value="without">No social links</option>
          </select>
          <button type="submit" className="btn">Filter</button>
          {filtered && <Link href="/leads" className="self-center text-sm underline">Clear</Link>}
        </form>
        {generate && <ServicePicker saved={savedServices(services?.value)} />}
        <p className="mb-3 text-sm font-semibold text-ink">{filtered ? `${rows.length} of ${total} leads` : `${total} leads`}</p>
        {rows.length === 0 ? (
          <EmptyState title="No leads found" text={filtered ? "Try a different search or filter." : "Add a client under Create lead."} />
        ) : (
          <DemoList brand={brand} reminder={savedReminder(reminderRow?.value)} rows={rows} studio={generate} write={String(params.write ?? "")} />
        )}
      </Section>
    </>
  );
}
