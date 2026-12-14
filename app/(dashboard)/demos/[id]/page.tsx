import Link from "next/link";
import { notFound } from "next/navigation";
import { BuildPanel } from "@/components/build-panel";
import { DeleteButton, DemoForm } from "@/components/forms";
import { PageBanner, Section } from "@/components/page";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { deleteDemoAction } from "@/lib/record-actions";

export default async function DemoPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  await requireUser();
  const { id } = await params;
  const [demo, clients] = await Promise.all([
    db.demo.findUnique({ where: { id }, include: { page: { select: { updatedAt: true } } } }),
    db.client.findMany({ select: { id: true, businessName: true }, orderBy: { businessName: "asc" } }),
  ]);
  if (!demo) notFound();
  const initial = Object.fromEntries(Object.entries(demo).filter(([, v]) => typeof v === "string")) as Record<string, string>;

  return (
    <>
      <PageBanner title={demo.title} intro="Demo details." />
      <Section>
        {demo.slug && <BuildPanel id={demo.id} slug={demo.slug} status={demo.buildStatus} error={demo.buildError} published={demo.published} built={!!demo.page} version={demo.page?.updatedAt.getTime() ?? 0} />}
        {(await searchParams).saved && <p role="status" className="mb-4 border-l-4 border-accent bg-white px-4 py-3 text-sm font-semibold text-ink">Saved.</p>}
        <DemoForm key={demo.updatedAt.getTime()} id={demo.id} initial={initial} clients={clients} />
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
          <Link href={`/clients/${demo.clientId}`} className="text-sm font-semibold text-brand underline">Back to client</Link>
          <DeleteButton action={deleteDemoAction.bind(null, demo.id)} label="Delete demo" warning={`Delete the demo "${demo.title}"? This cannot be undone.`} />
        </div>
      </Section>
    </>
  );
}
