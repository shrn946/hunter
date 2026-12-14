import { PageBanner, Section } from "@/components/page";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

export default async function OverviewPage() {
  await requireUser();
  const [clients, demos, proposals, emails, interested, converted] = await Promise.all([
    db.client.count(),
    db.demo.count(),
    db.proposal.count({ where: { status: { in: ["DRAFT", "APPROVED"] } } }),
    db.emailHistory.count({ where: { status: "ACCEPTED" } }),
    db.client.count({ where: { status: "INTERESTED" } }),
    db.client.count({ where: { status: "CONVERTED" } }),
  ]);
  const totals = [
    ["Total clients", clients],
    ["Total demos", demos],
    ["Proposals generated", proposals],
    ["Emails sent", emails],
    ["Interested clients", interested],
    ["Converted clients", converted],
  ] as const;

  return (
    <>
      <PageBanner title="Overview" intro="Clients, demos, proposals and outreach in one place." />
      <Section>
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {totals.map(([label, value]) => (
            <div key={label} className="border-l-4 border-accent bg-white p-6">
              <dt className="font-display text-sm font-bold uppercase tracking-[0.1em]">{label}</dt>
              <dd className="mt-1 font-display text-5xl font-extrabold text-ink">{value}</dd>
            </div>
          ))}
        </dl>
      </Section>
    </>
  );
}
