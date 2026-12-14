import type { Metadata } from "next";
import Link from "next/link";
import { Filters, Table } from "@/components/list";
import { EmptyState, PageBanner, Section } from "@/components/page";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { CLIENT_STATUS } from "@/lib/labels";

export const metadata: Metadata = { title: "Clients" };

export default async function ClientsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser();
  const params = await searchParams;
  const q = String(params.q ?? "").trim().slice(0, 100);
  const status = Object.hasOwn(CLIENT_STATUS, String(params.status)) ? (String(params.status) as keyof typeof CLIENT_STATUS) : "";
  const clients = await db.client.findMany({
    where: {
      ...(status && { status }),
      ...(q && { OR: [{ businessName: { contains: q } }, { websiteUrl: { contains: q } }, { email: { contains: q } }, { location: { contains: q } }] }),
    },
    include: { _count: { select: { demos: true } } },
    orderBy: { updatedAt: "desc" },
    take: 200,
  });

  return (
    <>
      <PageBanner title="Clients" intro="Businesses you want to work with." />
      <Section>
        <div className="mb-6"><Link href="/clients/new" className="btn">Add client</Link></div>
        <Filters q={q} status={status} options={CLIENT_STATUS} path="/clients" />
        {clients.length === 0 ? (
          <EmptyState title="No clients found" text={q || status ? "Try a different search or status." : "Add your first client to get started."} />
        ) : (
          <Table head={["Business", "Email", "Location", "Demos", "Status"]}>
            {clients.map((c) => (
              <tr key={c.id}>
                <td><Link href={`/clients/${c.id}`} className="font-semibold text-brand underline">{c.businessName}</Link></td>
                <td>{c.email}</td>
                <td>{c.location}</td>
                <td>{c._count.demos}</td>
                <td>{CLIENT_STATUS[c.status]}</td>
              </tr>
            ))}
          </Table>
        )}
      </Section>
    </>
  );
}
