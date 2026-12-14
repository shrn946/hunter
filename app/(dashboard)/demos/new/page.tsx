import type { Metadata } from "next";
import Link from "next/link";
import { DemoForm } from "@/components/forms";
import { EmptyState, PageBanner, Section } from "@/components/page";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Add demo" };

export default async function NewDemoPage({ searchParams }: { searchParams: Promise<{ client?: string }> }) {
  await requireUser();
  const { client } = await searchParams;
  const clients = await db.client.findMany({ select: { id: true, businessName: true, websiteUrl: true }, orderBy: { businessName: "asc" } });
  const chosen = clients.find((c) => c.id === client) ?? clients[0];

  return (
    <>
      <PageBanner title="Add demo" intro="Link a redesign demo to a client." />
      <Section>
        {chosen ? (
          <DemoForm clients={clients} initial={{ clientId: chosen.id, originalUrl: chosen.websiteUrl }} />
        ) : (
          <>
            <EmptyState title="Add a client first" text="Every demo belongs to a client." />
            <Link href="/clients/new" className="btn mt-6">Add client</Link>
          </>
        )}
      </Section>
    </>
  );
}
