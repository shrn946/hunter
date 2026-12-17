"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { removeLiveDemo } from "@/lib/live";
import { STUDIO } from "@/lib/mode";
import { canGenerate, kickOnline } from "@/lib/online";
import { setPublished } from "@/lib/outreach";

/** Queues a change to a built demo, or another try after a failure. */
export async function rebuildAction(id: string, form: FormData) {
  await requireUser();
  if (!(await canGenerate())) return;
  const change = String(form.get("change") ?? "").trim().slice(0, 4000);
  const demo = await db.demo.findUnique({ where: { id }, select: { page: { select: { demoId: true } } } });
  if (!demo || (demo.page && !change)) return;
  await db.demo.updateMany({
    where: { id, buildStatus: { in: ["DONE", "FAILED", "NONE"] } },
    data: { buildStatus: "QUEUED", buildError: null, ...(change && { buildPrompt: change }) },
  });
  kickOnline();
  revalidatePath(`/leads/${id}`);
}

export async function publishAction(id: string, published: boolean) {
  const user = await requireUser();
  // Unpublishing here also takes down the copy that was uploaded to the live site.
  if (STUDIO && !published && (await db.setting.findUnique({ where: { key: `uploaded:${id}` } }))) {
    const demo = await db.demo.findUnique({ where: { id }, select: { slug: true } });
    if (demo?.slug) await removeLiveDemo(demo.slug);
    await db.setting.delete({ where: { key: `uploaded:${id}` } });
    await db.demo.update({ where: { id }, data: { demoUrl: null } });
  }
  await setPublished(db, user.id, id, published);
  revalidatePath(`/leads/${id}`);
}
