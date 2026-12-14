import type { Metadata } from "next";
import { ClientForm } from "@/components/forms";
import { PageBanner, Section } from "@/components/page";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Add client" };

export default async function NewClientPage() {
  await requireUser();
  return (
    <>
      <PageBanner title="Add client" intro="Only the business name is required." />
      <Section><ClientForm /></Section>
    </>
  );
}
