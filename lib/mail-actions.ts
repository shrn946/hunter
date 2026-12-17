"use server";

import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { EmailList, splitEmails } from "@/lib/emails";
import { loadBrand } from "@/lib/brand";
import { composeHtml, composeText } from "@/lib/email-design";
import { mailReady, sendMail } from "@/lib/mailer";

export type TestState = { ok: boolean; message: string; values: { to: string; subject: string; text: string }; at: number } | undefined;

const Input = z.object({
  to: EmailList.refine((v) => !!v, "Enter a valid email address."),
  subject: z.string().trim().min(1, "Enter a subject.").max(190),
  text: z.string().trim().min(1, "Enter a message.").max(5000),
});

/** Sends the one email typed into the test form, to check the mail settings. */
export async function testEmailAction(_: TestState, form: FormData): Promise<TestState> {
  const user = await requireUser();
  const values = { to: String(form.get("to") ?? "").trim(), subject: String(form.get("subject") ?? ""), text: String(form.get("text") ?? "") };
  const reply = (ok: boolean, message: string) => ({ ok, message, values, at: Date.now() });
  const input = Input.safeParse(values);
  if (!input.success) return reply(false, input.error.issues[0].message);
  if (!mailReady()) return reply(false, "Add RESEND_API_KEY (or SMTP_PASSWORD) to the .env file first.");
  const { to, subject, text } = input.data;
  const addresses = splitEmails(to).slice(0, 10);
  const ids: string[] = [];
  try {
    const brand = await loadBrand();
    for (const address of addresses) ids.push((await sendMail(address, subject, composeText(text, null, brand, address), { html: composeHtml(text, null, brand, address) })) ?? "");
  } catch (e) {
    return reply(false, `Not sent to all: ${ids.length} of ${addresses.length} went out. ${(e as Error).message.slice(0, 300)}`);
  }
  await db.activityLog.create({ data: { userId: user.id, action: "test email sent", detail: { name: to } } });
  return reply(true, `The mail server accepted the email to ${to} (id ${ids.filter(Boolean).join(", ")}). Check the inbox, and the spam folder. Tests have no daily limit and are not counted.`);
}
