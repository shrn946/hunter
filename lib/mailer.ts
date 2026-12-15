import "server-only";

import nodemailer from "nodemailer";

const viaResend = () => Boolean(process.env.RESEND_API_KEY);

/** The address emails come from: MAIL_FROM_ADDRESS, else the SMTP login. With Resend it must be on a domain verified there. */
export const mailFrom = () => (process.env.MAIL_FROM_ADDRESS || process.env.SMTP_USER || "").trim();

/** Which service sends the email: Resend when its key is set, otherwise the SMTP mailbox. */
export const mailService = () => (viaResend() ? "Resend" : process.env.SMTP_HOST || "SMTP");

export const mailReady = () => (viaResend() ? Boolean(mailFrom()) : Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASSWORD));

const sender = () => ({ name: (process.env.MAIL_FROM_NAME || "Nyxens").replace(/[<>"\r\n]/g, ""), address: mailFrom() });

async function sendWithResend(to: string, subject: string, text: string) {
  const { name, address } = sender();
  const res = await fetch(process.env.RESEND_API_URL || "https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    // Replies go to the same address, which is the Hostinger mailbox.
    body: JSON.stringify({ from: `${name} <${address}>`, to: [to], subject, text, reply_to: address }),
    signal: AbortSignal.timeout(30_000),
  });
  const body = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
  if (!res.ok || !body.id) throw new Error(`Resend: ${String(body.message ?? `error ${res.status}`).slice(0, 300)}`);
  return body.id;
}

export async function sendMail(to: string, subject: string, text: string) {
  if (viaResend()) return sendWithResend(to, subject, text);
  const port = Number(process.env.SMTP_PORT || 465);
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    requireTLS: port === 587,
    auth: { user: process.env.SMTP_USER!, pass: process.env.SMTP_PASSWORD! },
    connectionTimeout: 15_000,
    socketTimeout: 30_000,
  });
  const info = await transport.sendMail({ from: sender(), to, subject, text });
  return info.messageId;
}
