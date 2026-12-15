import Link from "next/link";
import { notFound } from "next/navigation";
import { ClientForm, DeleteButton } from "@/components/forms";
import { PageBanner, Section } from "@/components/page";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { DEPLOYMENT_STATUS } from "@/lib/labels";
import { deleteClientAction } from "@/lib/record-actions";

export default async function ClientPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  await requireUser();
  const { id } = await params;
  const client = await db.client.findUnique({ where: { id }, include: { demos: { orderBy: { createdAt: "desc" } } } });
  if (!client) notFound();
  const initial = {
    ...Object.fromEntries(Object.entries(client).filter(([, v]) => typeof v === "string")),
    socialLinks: Array.isArray(client.socialLinks) ? client.socialLinks.join("\n") : "",
    originalSite: (client.originalSite as { notes?: string } | null)?.notes ?? "",
  };

  return (
    <>
      <PageBanner title={client.businessName} intro="Client details and demos." />
      <Section>
        {(await searchParams).saved && <p role="status" className="mb-4 border-l-4 border-accent bg-white px-4 py-3 text-sm font-semibold text-ink">Saved.</p>}
        <ClientForm key={client.updatedAt.getTime()} id={client.id} initial={initial} />
        <div className="mt-10 flex items-center justify-between gap-4">
          <h2 className="text-2xl font-bold tracking-wide text-ink">Demos</h2>
          <div className="flex flex-wrap gap-3">
            <Link href={`/leads/create?client=${client.id}`} className="btn">Create demo</Link>
            <Link href={`/leads/new?client=${client.id}`} className="self-center text-sm font-semibold text-brand underline">Add an existing demo</Link>
          </div>
        </div>
        <ul className="mt-4 divide-y divide-mist bg-white">
          {client.demos.length === 0 && <li className="px-4 py-3 text-sm">No demos yet.</li>}
          {client.demos.map((d) => (
            <li key={d.id} className="flex flex-wrap justify-between gap-2 px-4 py-3 text-sm">
              <Link href={`/leads/${d.id}`} className="font-semibold text-brand underline">{d.title}</Link>
              <span>{DEPLOYMENT_STATUS[d.deploymentStatus]}</span>
            </li>
          ))}
        </ul>
        <div className="mt-10">
          <DeleteButton action={deleteClientAction.bind(null, client.id)} label="Delete client" warning={`Delete ${client.businessName}, with its demos, proposals and email history? This cannot be undone.`} />
        </div>
      </Section>
    </>
  );
}
