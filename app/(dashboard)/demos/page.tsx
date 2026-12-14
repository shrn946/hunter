import type { Metadata } from "next";
import Link from "next/link";
import { DemoList } from "@/components/demo-list";
import { Filters } from "@/components/list";
import { EmptyState, PageBanner, Section } from "@/components/page";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { STUDIO } from "@/lib/mode";
import { DEPLOYMENT_STATUS } from "@/lib/labels";
import { composeEmail, shareLink } from "@/lib/outreach";

export const metadata: Metadata = { title: "Demos" };

export default async function DemosPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser();
  const params = await searchParams;
  const q = String(params.q ?? "").trim().slice(0, 100);
  const status = Object.hasOwn(DEPLOYMENT_STATUS, String(params.status)) ? (String(params.status) as keyof typeof DEPLOYMENT_STATUS) : "";
  const demos = await db.demo.findMany({
    where: {
      ...(status && { deploymentStatus: status }),
      ...(q && { OR: [{ title: { contains: q } }, { demoUrl: { contains: q } }, { client: { businessName: { contains: q } } }] }),
    },
    include: { client: { select: { businessName: true, email: true } }, page: { select: { updatedAt: true } } },
    orderBy: { updatedAt: "desc" },
    take: 200,
  });
  const uploads = await db.setting.findMany({ where: { key: { in: demos.map((d) => `uploaded:${d.id}`) } } });
  const rows = demos.map((d) => {
    const link = shareLink(d, uploads.find((s) => s.key === `uploaded:${d.id}`)?.value);
    return {
      id: d.id, title: d.title, business: d.client.businessName, email: d.client.email ?? "", url: d.demoUrl,
      deployment: DEPLOYMENT_STATUS[d.deploymentStatus], generated: !!d.slug, status: d.buildStatus, built: !!d.page,
      error: d.buildError, link, footer: composeEmail("", link), plainFooter: composeEmail("", null),
    };
  });

  return (
    <>
      <PageBanner title="Demos" intro="Redesign demos linked to each client." />
      <Section>
        <div className="mb-6 flex flex-wrap gap-4">
          <Link href="/demos/create" className="btn">Create demo</Link>
          <Link href="/demos/new" className="self-center text-sm font-semibold text-brand underline">Add an existing demo</Link>
        </div>
        <Filters q={q} status={status} options={DEPLOYMENT_STATUS} path="/demos" />
        {demos.length === 0 ? (
          <EmptyState title="No demos found" text={q || status ? "Try a different search or status." : "Add a client, then add a demo for them."} />
        ) : (
          <DemoList rows={rows} studio={STUDIO} />
        )}
      </Section>
    </>
  );
}
