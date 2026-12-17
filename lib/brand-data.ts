// What goes around the written words, read with whichever database client the caller has.
import type { PrismaClient } from "@prisma/client";
import type { Brand } from "./email-design";
import { mailFrom } from "./mailer";

export const SIGNATURE_KEY = "signature";
export type Signature = Pick<Brand, "name" | "role" | "phone" | "address">;

export async function signatureFrom(db: PrismaClient): Promise<Signature> {
  const row = await db.setting.findUnique({ where: { key: SIGNATURE_KEY } });
  return { name: "", role: "", phone: "", address: "", ...(row ? (JSON.parse(row.value) as Signature) : {}) };
}

/** The unsubscribe page is on the live site, which anyone can open. */
export async function brandFrom(db: PrismaClient): Promise<Brand> {
  const base = [process.env.LIVE_APP_URL, process.env.APP_URL].find((u) => u?.startsWith("https://"))?.replace(/\/$/, "");
  return { company: process.env.MAIL_FROM_NAME || "Nyxens", email: mailFrom(), ...(await signatureFrom(db)), unsubscribe: base ? `${base}/unsubscribe` : "" };
}
