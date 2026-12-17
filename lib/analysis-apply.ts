// Copies what an analysis found onto the matching lead, filling blanks only. Nothing already on the lead is changed.
import type { PrismaClient } from "@prisma/client";
import { urlKey } from "./urls";

type Email = { value: string };
type Phone = { value: string };
type Social = { platform: string; url: string };

const norm = (url: string) => url.toLowerCase().replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");

/** The lead for this analysis: the one chosen when it was queued, or the one with the same website. Returns what was added. */
export async function applyToLead(db: PrismaClient, analysis: { id: string; websiteUrl: string; clientId: string | null; emails: unknown; phones: unknown; socialLinks: unknown }) {
  let clientId = analysis.clientId;
  if (!clientId) {
    const key = urlKey(analysis.websiteUrl);
    if (!key) return "";
    const clients = await db.client.findMany({ where: { websiteUrl: { not: null } }, select: { id: true, websiteUrl: true } });
    clientId = clients.find((c) => urlKey(c.websiteUrl ?? "") === key)?.id ?? null;
  }
  if (!clientId) return "";
  const client = await db.client.findUnique({ where: { id: clientId }, select: { email: true, phone: true, socialLinks: true } });
  if (!client) return "";

  const emails = (Array.isArray(analysis.emails) ? analysis.emails : []) as Email[];
  const phones = (Array.isArray(analysis.phones) ? analysis.phones : []) as Phone[];
  const socials = (Array.isArray(analysis.socialLinks) ? analysis.socialLinks : []) as Social[];
  const data: { email?: string; phone?: string; socialLinks?: string[] } = {};
  const added: string[] = [];

  if (!client.email && emails[0]) {
    data.email = emails[0].value;
    added.push("email");
  }
  if (!client.phone && phones[0]) {
    data.phone = phones[0].value.slice(0, 60);
    added.push("phone");
  }
  const have = Array.isArray(client.socialLinks) ? (client.socialLinks as unknown[]).filter((v): v is string => typeof v === "string") : [];
  const fresh = socials.map((s) => s.url).filter((url) => !have.some((h) => norm(h) === norm(url)));
  if (fresh.length) {
    data.socialLinks = [...have, ...fresh].slice(0, 20);
    added.push(`${fresh.length} social link${fresh.length > 1 ? "s" : ""}`);
  }
  if (Object.keys(data).length) await db.client.update({ where: { id: clientId }, data });
  await db.siteAnalysis.update({ where: { id: analysis.id }, data: { clientId, appliedToLead: added.length ? `Added to lead: ${added.join(", ")}` : "Lead already had these details" } });
  return added.join(", ");
}
