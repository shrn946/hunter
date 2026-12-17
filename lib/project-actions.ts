"use server";

// The Projects screen: start everything from a link, then review and send in one step.
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { autoKey, hostName, readProject } from "@/lib/auto";
import { db } from "@/lib/db";
import { newSlug } from "@/lib/import";
import { uploadDemo } from "@/lib/live";
import { mailReady } from "@/lib/mailer";
import { applyClaudeMode } from "@/lib/claude-mode";
import { EmailList, joinEmails, splitEmails } from "@/lib/emails";
import { canGenerate, kickOnline } from "@/lib/online";
import { publicDemoUrl, setPublished } from "@/lib/outreach";
import { deleteClient, saveClient } from "@/lib/records";
import { saveProposalAction, sendAction, type Result } from "@/lib/studio-actions";
import { toUrl, urlKey } from "@/lib/urls";
import { ClientInput } from "@/lib/validation";

const Id = z.string().min(1).max(40);
const done = (message: string, ok = true): Result => {
  revalidatePath("/leads/create");
  return { ok, message };
};

/** Queues demos so that the website is read first and the proposal is written afterwards. */
async function queue(ids: string[]) {
  for (const id of ids) {
    await db.setting.upsert({ where: { key: autoKey(id) }, create: { key: autoKey(id), value: "1" }, update: { value: "1" } });
  }
  const { count } = await db.demo.updateMany({ where: { id: { in: ids }, slug: { not: null }, buildStatus: { in: ["NONE", "FAILED"] } }, data: { buildStatus: "QUEUED", buildError: null } });
  return count;
}

export async function autoStartAction(ids: string[]): Promise<Result> {
  await requireUser();
  if (!(await canGenerate())) return { ok: false, message: "Demos are generated on your computer." };
  const count = await queue(z.array(Id).min(1).max(100).parse(ids));
  kickOnline();
  return done(`${count} started.`, count > 0);
}

/**
 * One lead for each pasted link; a website you already have is not added twice.
 * With a demo it is queued for the worker. Without one, the website is read now and nothing is built.
 */
export async function startProjectsAction(text: string, withDemo: boolean): Promise<Result> {
  const user = await requireUser();
  if (!(await canGenerate())) return { ok: false, message: "Websites are read on your computer." };
  const words = z.string().max(5000).parse(text).split(/[\s,]+/).filter(Boolean);
  if (!words.length) return { ok: false, message: "Paste a website link first." };
  if (words.length > 20) return { ok: false, message: "Add up to 20 websites at a time." };

  const clients = await db.client.findMany({ where: { websiteUrl: { not: null } }, include: { demos: { where: { slug: { not: null } }, include: { page: { select: { demoId: true } } } } } });
  const byKey = new Map(clients.map((c) => [urlKey(c.websiteUrl!), c]));
  const seen = new Set<string>();
  const ids: string[] = [];
  const skipped: string[] = [];
  for (const word of words) {
    const url = toUrl(word);
    const key = urlKey(word);
    if (!url || !key) {
      skipped.push(`${word} is not a website address`);
      continue;
    }
    if (seen.has(key)) continue;
    seen.add(key);
    const known = byKey.get(key);
    const demo = known?.demos[0];
    if (demo) {
      if (demo.page) skipped.push(`${known.businessName} already has a demo`);
      else if (!withDemo && demo.siteDetails) skipped.push(`${known.businessName} is already in your leads`);
      else ids.push(demo.id);
      continue;
    }
    const client = known ?? (await saveClient(db, user.id, ClientInput.parse({ businessName: hostName(url), websiteUrl: url })));
    const made = await db.demo.create({ data: { clientId: client.id, title: `${client.businessName} redesign`, originalUrl: url, slug: newSlug(client.businessName) } });
    await db.activityLog.create({ data: { userId: user.id, clientId: client.id, action: withDemo ? "demo requested" : "website imported", detail: { name: client.businessName } } });
    ids.push(made.id);
  }

  let count = 0;
  if (withDemo) {
    count = ids.length ? await queue(ids) : 0;
    kickOnline();
  } else {
    const { model } = await applyClaudeMode(db);
    for (const id of ids) {
      try {
        await readProject(db, id, model);
        count++;
      } catch (e) {
        skipped.push(`Added, but the website could not be read: ${(e as Error).message.slice(0, 160)}`);
      }
    }
  }
  const notes = skipped.length ? ` ${skipped.join("; ")}.` : "";
  return done(`${count} ${withDemo ? "added, demo started" : "added with the details from the website"}.${notes}`, count > 0 && !skipped.length);
}

const Review = z.object({ id: Id, to: EmailList.refine((v) => !!v, "Enter a valid email address."), subject: z.string().trim().min(1, "Enter a subject.").max(190), body: z.string().trim().min(1, "Enter a message.").max(5000) });

/** Keeps your changes without sending anything. */
export async function saveReviewAction(input: unknown): Promise<Result> {
  await requireUser();
  const data = Review.extend({ to: EmailList }).safeParse(input);
  if (!data.success) return { ok: false, message: data.error.issues[0].message };
  const { id, to, subject, body } = data.data;
  const p = await db.proposal.findUnique({ where: { id }, select: { clientId: true } });
  if (!p) return { ok: false, message: "That proposal no longer exists." };
  if (to) await db.client.update({ where: { id: p.clientId }, data: { email: to } });
  const saved = await saveProposalAction(id, subject, body);
  return saved.ok ? done("Saved.") : saved;
}

/** The one Send button: puts the demo online, approves exactly this text, and sends it. */
export async function reviewSendAction(input: unknown): Promise<Result> {
  const user = await requireUser();
  const data = Review.safeParse(input);
  if (!data.success) return { ok: false, message: data.error.issues[0].message };
  if (!mailReady()) return { ok: false, message: "Add RESEND_API_KEY (or SMTP_PASSWORD) to the .env file first." };
  const { id, subject, body } = data.data;
  const to = data.data.to;
  const p = await db.proposal.findUnique({ where: { id }, include: { client: true, emails: { where: { status: { in: ["SENDING", "ACCEPTED"] } }, take: 1 } } });
  if (!p?.demoId) return { ok: false, message: "That proposal no longer exists." };
  if (p.emails.length) return { ok: false, message: `Already sent to ${p.emails[0].recipient}.` };

  try {
    if (publicDemoUrl("x")) await setPublished(db, user.id, p.demoId, true);
    else await uploadDemo(db, user.id, p.demoId);
  } catch (e) {
    return { ok: false, message: `The demo could not be put online: ${(e as Error).message.replace(/mysql:\/\/\S+/g, "").slice(0, 160)}` };
  }
  if (p.client.email !== to) await db.client.update({ where: { id: p.clientId }, data: { email: to } });

  // Approve once. A second click keeps the first approval time, which is what stops a double send.
  const approval = { subject, body, status: "APPROVED" as const, approvedAt: new Date(), error: null };
  const first = await db.proposal.updateMany({ where: { id, status: { in: ["DRAFT", "FAILED"] } }, data: approval });
  if (!first.count) await db.proposal.updateMany({ where: { id, status: "APPROVED", NOT: { subject, body } }, data: approval });
  return sendAction(id);
}

/** Removes the client with its demos, proposals and email history. The page asks first. */
export async function deleteLeadAction(clientId: string): Promise<Result> {
  const user = await requireUser();
  const client = await db.client.findUnique({ where: { id: Id.parse(clientId) }, select: { id: true, businessName: true, demos: { select: { id: true } } } });
  if (!client) return done("That lead is already gone.");
  await db.setting.deleteMany({ where: { key: { in: client.demos.flatMap((d) => [autoKey(d.id), `uploaded:${d.id}`]) } } });
  await deleteClient(db, user.id, client.id);
  revalidatePath("/", "layout");
  return done(`${client.businessName} deleted.`);
}
