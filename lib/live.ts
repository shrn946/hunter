// Puts a demo built on this computer online, so studio.nyxens.com can serve it.
import { PrismaClient } from "@prisma/client";
import { urlKey } from "./urls";

export const liveBase = () => process.env.LIVE_APP_URL?.replace(/\/$/, "") || "";

/** True when this computer and the live site use one database, so there is nothing to copy. */
export const sharedDb = () => !!process.env.LIVE_DATABASE_URL && process.env.DATABASE_URL === process.env.LIVE_DATABASE_URL;

async function withLive<T>(work: (live: PrismaClient) => Promise<T>) {
  const url = process.env.LIVE_DATABASE_URL;
  if (!url || !liveBase().startsWith("https://")) throw new Error("Set LIVE_DATABASE_URL and LIVE_APP_URL in .env.");
  const live = new PrismaClient({ datasources: { db: { url } } });
  try {
    return await work(live);
  } finally {
    await live.$disconnect();
  }
}

export async function uploadDemo(db: PrismaClient, userId: string, demoId: string) {
  const demo = await db.demo.findUnique({ where: { id: demoId }, include: { page: true, client: true } });
  if (!demo?.page || !demo.slug) throw new Error("Build the demo first.");
  const { client, page, slug } = demo;
  const link = `${liveBase()}/d/${slug}`;

  if (sharedDb()) {
    // The live site already reads this page: uploading only switches its public link on.
    if (!liveBase().startsWith("https://")) throw new Error("Set LIVE_APP_URL in .env.");
    await db.$transaction([
      db.demo.update({ where: { id: demo.id }, data: { published: true, demoUrl: link, deploymentStatus: "LIVE" } }),
      db.client.update({ where: { id: client.id }, data: { demoUrl: link } }),
      db.activityLog.create({ data: { userId, clientId: client.id, action: "demo uploaded to live", detail: { name: demo.title } } }),
    ]);
    return link;
  }

  await withLive(async (live) => {
    // A client already added online keeps its own details; only the demo link is filled in.
    const sites = await live.client.findMany({ select: { id: true, websiteUrl: true } });
    const match = sites.find((c) => c.id === client.id || (client.websiteUrl && urlKey(c.websiteUrl ?? "") === urlKey(client.websiteUrl)));
    const clientId = match?.id ?? (await live.client.create({
      data: {
        id: client.id, businessName: client.businessName, websiteUrl: client.websiteUrl, email: client.email, phone: client.phone,
        location: client.location, description: client.description, socialLinks: client.socialLinks ?? undefined, status: "DEMO_CREATED",
      },
    })).id;
    const data = { title: demo.title, originalUrl: demo.originalUrl, demoUrl: link, published: true, buildStatus: "DONE" as const, deploymentStatus: "LIVE" as const };
    const copy = await live.demo.upsert({ where: { slug }, create: { ...data, slug, clientId }, update: data });
    await live.demoPage.upsert({ where: { demoId: copy.id }, create: { demoId: copy.id, html: page.html }, update: { html: page.html } });
    await live.client.update({ where: { id: clientId }, data: { demoUrl: link } });
  });

  const value = String(page.updatedAt.getTime());
  await db.$transaction([
    db.demo.update({ where: { id: demo.id }, data: { published: true, demoUrl: link, deploymentStatus: "LIVE" } }),
    db.client.update({ where: { id: client.id }, data: { demoUrl: link } }),
    db.setting.upsert({ where: { key: `uploaded:${demo.id}` }, create: { key: `uploaded:${demo.id}`, value }, update: { value } }),
    db.activityLog.create({ data: { userId, clientId: client.id, action: "demo uploaded to live", detail: { name: demo.title } } }),
  ]);
  return link;
}

export async function removeLiveDemo(slug: string) {
  await withLive((live) => live.demo.updateMany({ where: { slug }, data: { published: false, deploymentStatus: "NOT_DEPLOYED" } }));
}
