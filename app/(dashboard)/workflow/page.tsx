import type { Metadata } from "next";
import { PageBanner } from "@/components/page";
import { ClientsSection } from "@/components/workflow/clients-section";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Clients" };

export default async function WorkflowPage({ searchParams }: { searchParams: Promise<{ find?: string }> }) {
  await requireUser();
  const { find } = await searchParams;
  return (
    <>
      <PageBanner title="Clients" intro="Upload a file, search it for new leads, then analyze a website or generate a demo." />
      <ClientsSection find={typeof find === "string" ? find.slice(0, 200) : ""} />
    </>
  );
}
