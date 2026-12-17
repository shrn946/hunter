import { splitEmails } from "./emails";
import { randomBytes } from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import type { Row } from "./import-parse";
import { toUrl, urlKey } from "./urls";

export type Check = { state: "ready" | "existing" | "duplicate" | "invalid"; note: string };

export const newSlug = (name: string) => `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "demo"}-${randomBytes(4).toString("hex")}`;

const digits = (value: string | null | undefined) => (value ?? "").replace(/\D/g, "");

/** Two rows with the same key are the same lead: the same website, or without one, the same name and phone. */
export const leadKey = (name: string, website: string | null | undefined, phone: string | null | undefined) =>
  urlKey(website ?? "") || `name:${name.trim().toLowerCase().replace(/\s+/g, " ")}|${digits(phone)}`;

async function clientsByKey(db: PrismaClient) {
  const clients = await db.client.findMany({ select: { id: true, businessName: true, websiteUrl: true, phone: true, demos: { where: { slug: { not: null } }, select: { id: true } } } });
  return new Map(clients.map((c) => [leadKey(c.businessName, c.websiteUrl, c.phone), c]));
}

/** Says what will happen to each row, in the order given. */
export async function checkRows<T extends Row>(db: PrismaClient, rows: T[]) {
  const existing = await clientsByKey(db);
  const seen = new Set<string>();
  return rows.map((row): T & Check => {
    const check = (state: Check["state"], note: string) => ({ ...row, state, note });
    // A website is optional: a lead can be just a name and a phone number.
    if (row.websiteUrl.trim() && !urlKey(row.websiteUrl)) return check("invalid", "The website address is not valid.");
    if (!row.businessName.trim()) return check("invalid", "Add a business name.");
    const key = leadKey(row.businessName, row.websiteUrl, row.phone);
    if (row.email && !splitEmails(row.email).every((e) => /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(e))) return check("invalid", "The email address is not valid.");
    if (seen.has(key)) return check("duplicate", urlKey(row.websiteUrl) ? "Same website as a row above." : "Same name and phone as a row above.");
    seen.add(key);
    const client = existing.get(key);
    if (client?.demos.length) return check("duplicate", `Already has a demo (${client.businessName}).`);
    if (client) return check("existing", `Uses the existing client ${client.businessName}.`);
    return check("ready", urlKey(row.websiteUrl) ? "Ready to import." : "Ready to import, without a website.");
  });
}

/** Creates one client and one pending demo per good row. Bad and duplicate rows stay for review. */
export async function importRows(db: PrismaClient, userId: string) {
  const rows = await checkRows(db, await db.importRow.findMany({ orderBy: [{ createdAt: "asc" }, { id: "asc" }] }));
  const existing = await clientsByKey(db);
  let count = 0;
  for (const row of rows) {
    if (row.state !== "ready" && row.state !== "existing") continue;
    const url = toUrl(row.websiteUrl);
    const key = leadKey(row.businessName, url, row.phone);
    await db.$transaction(async (tx) => {
      // Deleting first means a double click cannot import the same row twice.
      if (!(await tx.importRow.deleteMany({ where: { id: row.id } })).count) return;
      const client = existing.get(key) ?? (await tx.client.create({
        data: {
          businessName: row.businessName.trim(), websiteUrl: url || null, email: row.email.toLowerCase() || null, phone: row.phone || null,
          location: row.location || null, socialLinks: row.socialLinks.split(/\s+/).filter(Boolean),
        },
      }));
      await tx.demo.create({ data: { clientId: client.id, title: `${row.businessName.trim()} redesign`.slice(0, 190), originalUrl: url || null, slug: newSlug(row.businessName) } });
      await tx.activityLog.create({ data: { userId, clientId: client.id, action: "website imported", detail: { name: row.businessName } } });
      count++;
    });
  }
  return count;
}
