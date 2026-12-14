import type { Metadata } from "next";
import { EmptyState, PageBanner, Section } from "@/components/page";

export const metadata: Metadata = { title: "Proposals" };

export default function ProposalsPage() {
  return (
    <>
      <PageBanner title="Proposals" intro="Write, edit and approve proposals." />
      <Section>
        <EmptyState title="Nothing here yet" text="Proposals will be listed here." />
      </Section>
    </>
  );
}
