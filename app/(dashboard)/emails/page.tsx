import type { Metadata } from "next";
import { PageBanner, Section } from "@/components/page";
import { TestEmailForm } from "@/components/test-email-form";
import { requireUser } from "@/lib/auth";
import { mailReady } from "@/lib/mailer";

export const metadata: Metadata = { title: "Emails" };

export default async function EmailsPage() {
  const user = await requireUser();
  return (
    <>
      <PageBanner title="Emails" intro="Check that sending works before writing to a client." />
      <Section>
        <h2 className="mb-2 text-2xl font-bold tracking-wide text-ink">Send a test email</h2>
        <p className="mb-4 text-sm">
          {mailReady() ? `Sends from ${process.env.SMTP_USER} through ${process.env.SMTP_HOST}.` : "Sending is off until SMTP_PASSWORD (the mailbox password) is set in the .env file."}
        </p>
        <TestEmailForm to={user.email} />
      </Section>
    </>
  );
}
