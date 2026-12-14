import "server-only";

import nodemailer from "nodemailer";

export const mailReady = () => Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASSWORD);

export async function sendMail(to: string, subject: string, text: string) {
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
  const info = await transport.sendMail({ from: { name: process.env.MAIL_FROM_NAME || "Nyxens", address: process.env.SMTP_USER! }, to, subject, text });
  return info.messageId;
}
