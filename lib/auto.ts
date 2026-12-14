// What "Start" does after the demo is queued: read the website first, and ask for the proposal afterwards.
// A Setting row marks the demo, so no database change is needed.
import type { PrismaClient } from "@prisma/client";
import { analyzeSite } from "./analyze";

export const autoKey = (demoId: string) => `auto:${demoId}`;

/** The name a project carries until the website has been read. */
export const hostName = (url: string) => new URL(url).hostname.replace(/^www\./, "");

/** Fills in the business details from the website. Anything you typed yourself stays. */
export async function readProject(db: PrismaClient, demoId: string, model: string) {
  const demo = await db.demo.findUnique({ where: { id: demoId }, include: { client: true } });
  if (!demo?.originalUrl || demo.siteDetails) return;
  const { found } = await analyzeSite(demo.originalUrl, model);
  const client = demo.client;
  const name = client.businessName === hostName(demo.originalUrl) ? found.businessName || client.businessName : client.businessName;
  const socials = client.socialLinks as string[] | null;
  await db.$transaction([
    db.client.update({
      where: { id: client.id },
      data: {
        businessName: name,
        email: client.email ?? (found.email || null),
        phone: client.phone ?? (found.phone.slice(0, 190) || null),
        location: client.location ?? (found.location || null),
        ...(!socials?.length && { socialLinks: found.socialLinks }),
      },
    }),
    db.demo.update({ where: { id: demo.id }, data: { title: `${name} redesign`.slice(0, 190), siteDetails: found.details } }),
  ]);
}

/** The demo is built: ask for its proposal, once. */
export async function finishAuto(db: PrismaClient, demoId: string, clientId: string) {
  if (!(await db.proposal.findFirst({ where: { demoId }, select: { id: true } }))) await db.proposal.create({ data: { demoId, clientId } });
  await db.setting.deleteMany({ where: { key: autoKey(demoId) } });
}
