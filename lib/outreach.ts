import type { PrismaClient } from "@prisma/client";

export const PORTFOLIO = "https://nyxens.com/portfolio";
export const YOUTUBE = "https://www.youtube.com/@wp_design_lab";
export const DAILY_LIMIT = 20;

/** The address a client can open, or null when the app has no public address. */
export function publicDemoUrl(slug: string) {
  const base = process.env.APP_URL?.replace(/\/$/, "");
  return base?.startsWith("https://") ? `${base}/d/${slug}` : null;
}

/** Exactly what is sent: the written text plus the links, which are never left to the model. */
export function composeEmail(body: string, demoUrl: string | null) {
  return [
    body.trim(),
    `${demoUrl ? `Here is the new design: ${demoUrl}\nMore` : "Some"} of our work: ${PORTFOLIO}\nVideos: ${YOUTUBE}`,
    `Best regards,\n${process.env.MAIL_FROM_NAME || "Nyxens"}`,
    "If you would rather not hear from me again, just reply and say so.",
  ].join("\n\n");
}

type Shareable = { slug: string | null; demoUrl: string | null; published: boolean; page: { updatedAt: Date } | null };

/** The demo link that can go into an email today, or null. `uploaded` is the page time recorded at upload. */
export function shareLink(demo: Shareable, uploaded: string | undefined) {
  // A demo added by hand lives wherever you put it.
  if (!demo.slug) return /^https?:\/\//.test(demo.demoUrl ?? "") ? demo.demoUrl : null;
  if (!demo.page || !demo.published) return null;
  if (uploaded && demo.page.updatedAt.getTime() > Number(uploaded)) return null;
  const live = process.env.LIVE_APP_URL?.replace(/\/$/, "");
  return publicDemoUrl(demo.slug) ?? (live && demo.demoUrl?.startsWith(`${live}/d/`) ? demo.demoUrl : null);
}

export async function setPublished(db: PrismaClient, userId: string, demoId: string, published: boolean) {
  const demo = await db.demo.findUnique({ where: { id: demoId }, select: { title: true, slug: true, clientId: true, demoUrl: true, page: { select: { demoId: true } } } });
  if (!demo?.page || !demo.slug) return false;
  const link = publicDemoUrl(demo.slug);
  const demoUrl = published ? (link ?? demo.demoUrl) : demo.demoUrl === link ? null : demo.demoUrl;
  await db.demo.update({ where: { id: demoId }, data: { published, demoUrl, deploymentStatus: published && link ? "LIVE" : "NOT_DEPLOYED" } });
  if (link && published) await db.client.update({ where: { id: demo.clientId }, data: { demoUrl: link } });
  else if (link) await db.client.updateMany({ where: { id: demo.clientId, demoUrl: link }, data: { demoUrl: null } });
  await db.activityLog.create({ data: { userId, clientId: demo.clientId, action: published ? "demo published" : "demo unpublished", detail: { name: demo.title } } });
  return true;
}
