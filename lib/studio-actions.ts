"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { analyzeSite, type Found } from "@/lib/analyze";
import { db } from "@/lib/db";
import { importRows, newSlug } from "@/lib/import";
import { liveBase, uploadDemo } from "@/lib/live";
import { mailFrom, mailReady, sendMail } from "@/lib/mailer";
import { applyClaudeMode } from "@/lib/claude-mode";
import { canGenerate, kickOnline } from "@/lib/online";
import { loadBrand } from "@/lib/brand";
import { composeHtml, composeText } from "@/lib/email-design";
import { isUnsubscribed } from "@/lib/unsubscribe";
import { emailProblem, joinEmails, splitEmails } from "@/lib/emails";
import { DAILY_LIMIT, publicDemoUrl, setPublished, shareLink } from "@/lib/outreach";
import { saveClient } from "@/lib/records";
import { toUrl, urlKey } from "@/lib/urls";
import { ClientInput } from "@/lib/validation";

export type Result = { ok: boolean; message: string };

const Ids = z.array(z.string().min(1).max(40)).min(1).max(500);
const Id = z.string().min(1).max(40);
const field = (max: number) => z.string().trim().max(max).default("");
const RowInput = z.object({ businessName: field(190), websiteUrl: field(500), email: field(190), phone: field(60), location: field(190), socialLinks: field(2000) });

async function studioUser() {
  const user = await requireUser();
  if (!(await canGenerate())) throw new Error("Only available on your computer.");
  return user;
}

/** The address a client can open: this app when hosted, or the live copy once uploaded. */
const linkFor = (d: { slug: string | null; demoUrl: string | null }) =>
  d.slug ? (publicDemoUrl(d.slug) ?? (liveBase() && d.demoUrl?.startsWith(`${liveBase()}/d/`) ? d.demoUrl : null)) : null;

const done = (message: string, ok = true): Result => {
  revalidatePath("/leads/create");
  return { ok, message };
};

export async function addRowsAction(input: unknown): Promise<Result> {
  await requireUser();
  const rows = z.array(RowInput).min(1).max(500).safeParse(input);
  if (!rows.success) return { ok: false, message: "The file needs 1 to 500 rows with reasonably short values." };
  const start = Date.now();
  // A millisecond apart, so the table keeps the order of the file.
  await db.importRow.createMany({ data: rows.data.map((r, i) => ({ ...r, createdAt: new Date(start + i) })) });
  return done(`${rows.data.length} rows added. Review them in Imported Websites.`);
}

export async function updateRowAction(id: string, input: unknown): Promise<Result> {
  await requireUser();
  const row = RowInput.safeParse(input);
  if (!row.success) return { ok: false, message: "One of the values is too long." };
  await db.importRow.updateMany({ where: { id: Id.parse(id) }, data: row.data });
  return done("Saved.");
}

export async function removeRowsAction(ids: string[]): Promise<Result> {
  await requireUser();
  await db.importRow.deleteMany({ where: { id: { in: Ids.parse(ids) } } });
  return done("Rows removed.");
}

export async function importAction(): Promise<Result> {
  const user = await requireUser();
  const count = await importRows(db, user.id);
  return done(count ? `${count} websites imported. Start their demos in Demo Generation.` : "Nothing to import: fix or remove the rows below.", count > 0);
}

/** Start, retry, and stop for the chosen demos. */
export async function buildControlAction(action: "start" | "stop", ids: string[]): Promise<Result> {
  await studioUser();
  const id = { in: Ids.parse(ids) };
  if (action === "start") {
    const { count } = await db.demo.updateMany({ where: { id, slug: { not: null }, buildStatus: { in: ["NONE", "FAILED"] } }, data: { buildStatus: "QUEUED", buildError: null } });
    kickOnline();
    return done(`${count} added to the queue.`);
  }
  // A stopped change to an existing page goes back to "Demo Created"; the worker cancels anything running.
  const where = { id, buildStatus: { in: ["QUEUED" as const, "BUILDING" as const] } };
  const changed = await db.demo.updateMany({ where: { ...where, page: { isNot: null } }, data: { buildStatus: "DONE" } });
  const fresh = await db.demo.updateMany({ where, data: { buildStatus: "NONE" } });
  return done(`${changed.count + fresh.count} stopped.`);
}

export async function pauseAction(paused: boolean): Promise<Result> {
  await studioUser();
  const value = paused ? "1" : "0";
  await db.setting.upsert({ where: { key: "paused" }, create: { key: "paused", value }, update: { value } });
  return done(paused ? "Paused. The demo being built now will finish." : "Resumed.");
}

export async function writeProposalsAction(demoIds: string[], instructions = ""): Promise<Result> {
  const user = await requireUser();
  const demos = await db.demo.findMany({ where: { id: { in: Ids.parse(demoIds) }, page: { isNot: null } }, include: { proposals: { orderBy: { createdAt: "asc" }, take: 1 } } });
  const note = z.string().trim().max(2000).parse(instructions) || null;
  let count = 0;
  for (const demo of demos) {
    const current = demo.proposals[0];
    if (current?.status === "QUEUED" || current?.status === "GENERATING") continue;
    const data = { status: "QUEUED" as const, instructions: note, error: null, approvedAt: null };
    if (current) await db.proposal.update({ where: { id: current.id }, data });
    else await db.proposal.create({ data: { ...data, clientId: demo.clientId, demoId: demo.id, authorId: user.id } });
    count++;
  }
  kickOnline();
  return done(`${count} proposals queued.`, count > 0);
}

export async function saveProposalAction(id: string, subject: string, body: string): Promise<Result> {
  await requireUser();
  const input = z.object({ subject: z.string().trim().min(1).max(190), body: z.string().trim().min(1).max(5000) }).safeParse({ subject, body });
  if (!input.success) return { ok: false, message: "The email needs a subject (under 190 characters) and a message." };
  // Any edit removes the approval.
  const { count } = await db.proposal.updateMany({ where: { id: Id.parse(id), status: { in: ["DRAFT", "APPROVED", "FAILED"] } }, data: { ...input.data, status: "DRAFT", approvedAt: null, error: null } });
  return done(count ? "Saved. Approve it before sending." : "It is being written; try again shortly.", count > 0);
}

export async function approveAction(ids: string[]): Promise<Result> {
  const user = await requireUser();
  const list = await db.proposal.findMany({ where: { id: { in: Ids.parse(ids) }, status: "DRAFT" }, include: { client: true } });
  let count = 0;
  let problem = "";
  for (const p of list) {
    if (!p.client.email || !p.demoId) continue;
    // On your computer, approving puts the demo on the live site so the link in the email works.
    try {
      if (publicDemoUrl("x")) await setPublished(db, user.id, p.demoId, true);
      else await uploadDemo(db, user.id, p.demoId);
    } catch (e) {
      problem = (e as Error).message.replace(/mysql:\/\/\S+/g, "").slice(0, 160);
      continue;
    }
    await db.proposal.update({ where: { id: p.id }, data: { status: "APPROVED", approvedAt: new Date() } });
    count++;
  }
  const skipped = ids.length - count;
  return done(`${count} approved and their demos published.${skipped ? ` ${skipped} skipped (${problem || "no client email, or not a draft"}).` : ""}`, count > 0);
}

/** Sends one approved email. The page calls this once per selected client, so each has its own result. */
export async function sendAction(id: string): Promise<Result> {
  const user = await requireUser();
  if (!mailReady()) return { ok: false, message: "Add RESEND_API_KEY (or the SMTP settings) first." };
  const p = await db.proposal.findUnique({ where: { id: Id.parse(id) }, include: { client: true, demo: true } });
  if (!p || p.status !== "APPROVED" || !p.approvedAt) return { ok: false, message: "Only approved emails can be sent." };
  const addresses = splitEmails(p.client.email);
  const url = p.demo ? linkFor(p.demo) : null;
  if (!addresses.length) return { ok: false, message: `${p.client.businessName} has no email address.` };
  if (!url || !p.demo?.published) return { ok: false, message: "Upload the demo to the live site first." };
  const uploaded = await db.setting.findUnique({ where: { key: `uploaded:${p.demoId}` } });
  const changed = await db.demoPage.findUnique({ where: { demoId: p.demoId! }, select: { updatedAt: true } });
  if (uploaded && changed && changed.updatedAt.getTime() > Number(uploaded.value)) return { ok: false, message: "The demo changed after it was uploaded. Upload the changes first." };

  const brand = await loadBrand();
  const approvedAt = p.approvedAt;
  const sent: string[] = [];
  const problems: string[] = [];
  for (const to of addresses) {
    if (await isUnsubscribed(to)) {
      problems.push(`${to} has unsubscribed`);
      continue;
    }
    const text = composeText(p.body, url, brand, to, p.client.websiteUrl);
    // One send per approval and address. Serialisable, so two clicks cannot send twice.
    const record = await db.$transaction(async (tx) => {
      if (await tx.emailHistory.findFirst({ where: { proposalId: p.id, recipient: to, createdAt: { gte: approvedAt }, status: { in: ["SENDING", "ACCEPTED"] } } })) return "sent";
      const day = new Date(Date.now() - 24 * 60 * 60 * 1000);
      if ((await tx.emailHistory.count({ where: { createdAt: { gte: day }, status: { in: ["SENDING", "ACCEPTED"] } } })) >= DAILY_LIMIT) return "limit";
      return tx.emailHistory.create({ data: { clientId: p.clientId, proposalId: p.id, sentById: user.id, recipient: to, subject: p.subject, body: text } });
    }, { isolationLevel: "Serializable" });
    if (record === "sent") {
      problems.push(`already sent to ${to}`);
      continue;
    }
    if (record === "limit") {
      problems.push(`the limit of ${DAILY_LIMIT} emails in 24 hours is reached`);
      break;
    }
    try {
      const messageId = await sendMail(to, p.subject, text, { html: composeHtml(p.body, url, brand, to, p.client.websiteUrl), unsubscribe: brand.unsubscribe });
      await db.emailHistory.update({ where: { id: record.id }, data: { status: "ACCEPTED", messageId } });
      sent.push(to);
    } catch (e) {
      const error = (e as Error).message.slice(0, 500);
      await db.emailHistory.update({ where: { id: record.id }, data: { status: "FAILED", error } });
      problems.push(`failed for ${to}: ${error}`);
    }
  }
  if (sent.length) {
    await db.client.updateMany({ where: { id: p.clientId, status: { in: ["NEW", "DEMO_CREATED", "PROPOSAL_READY"] } }, data: { status: "SENT" } });
    await db.activityLog.create({ data: { userId: user.id, clientId: p.clientId, action: "email sent", detail: { name: p.client.businessName } } });
  }
  return done([sent.length && `Sent to ${sent.join(", ")}.`, problems.length && `Not sent: ${problems.join("; ")}.`].filter(Boolean).join(" "), !problems.length);
}

/** Sends the email to your own mailbox only. Not recorded as a client send. */
export async function sendTestAction(id: string): Promise<Result> {
  await requireUser();
  if (!mailReady()) return { ok: false, message: "Add RESEND_API_KEY (or the SMTP settings) first." };
  const p = await db.proposal.findUnique({ where: { id: Id.parse(id) }, include: { demo: true, client: true } });
  if (!p?.body || !p.demo?.slug) return { ok: false, message: "There is nothing to send yet." };
  try {
    const brand = await loadBrand();
    await sendMail(mailFrom(), `[Test] ${p.subject}`, composeText(p.body, linkFor(p.demo), brand, "", p.client.websiteUrl), { html: composeHtml(p.body, linkFor(p.demo), brand, "", p.client.websiteUrl) });
    return { ok: true, message: `Test sent to ${mailFrom()}.` };
  } catch (e) {
    return { ok: false, message: (e as Error).message.slice(0, 300) };
  }
}

/** Reads the website and suggests the project's details. Saves nothing: you check them first. */
export async function analyzeAction(address: string): Promise<Result & { url?: string; found?: Found }> {
  await studioUser();
  const url = toUrl(field(500).parse(address));
  if (!url) return { ok: false, message: "Enter the website address first." };
  const { model } = await applyClaudeMode(db);
  try {
    const { found, claudeError } = await analyzeSite(url, model);
    const got = [found.email && "email", found.phone && "phone", found.location && "location", found.socialLinks.length && `${found.socialLinks.length} social link(s)`].filter(Boolean);
    const missing = [!found.email && "email", !found.phone && "phone", !found.socialLinks.length && "social links"].filter(Boolean);
    const summary = `Found: ${got.join(", ") || "no contact details"}.${missing.length ? ` Not found: ${missing.join(", ")}.` : ""} Check the boxes, then add the client.`;
    return { ok: !claudeError, message: claudeError ? `Claude could not organise it (${claudeError}). What the page itself shows is filled in.` : summary, url, found };
  } catch (e) {
    return { ok: false, message: `Could not read that website: ${(e as Error).message.slice(0, 200)}` };
  }
}

const Project = z.object({ clientId: field(40), businessName: field(190), websiteUrl: field(500), email: field(190), phone: field(60), location: field(190), socialLinks: field(3000), details: field(8000), prompt: field(4000) });

/** Adds one client with one pending demo, and queues the build if asked. */
export async function addProjectAction(input: unknown, build: boolean): Promise<Result> {
  const user = await requireUser();
  if (build && !(await canGenerate())) return { ok: false, message: "Demos are generated on your computer." };
  if (build) kickOnline();
  const parsed = Project.safeParse(input);
  if (!parsed.success) return { ok: false, message: "One of the boxes is too long." };
  const { clientId, businessName, websiteUrl, email, phone, location, socialLinks, details, prompt } = parsed.data;
  const url = websiteUrl ? toUrl(websiteUrl) : "";
  if (websiteUrl && !url) return { ok: false, message: "That website address is not valid." };
  if (!url && !details) return { ok: false, message: "Give a website address, or add some details about the business." };
  const data = ClientInput.safeParse({ businessName, websiteUrl: url ?? "", email, phone, location, socialLinks });
  if (!data.success) return { ok: false, message: data.error.issues[0].message };

  // The same website means the same client, so no second record is made.
  let client = clientId ? await db.client.findUnique({ where: { id: clientId } }) : null;
  if (!client && url) {
    const all = await db.client.findMany({ where: { websiteUrl: { not: null } } });
    client = all.find((c) => urlKey(c.websiteUrl!) === urlKey(url)) ?? null;
  }
  if (client && (await db.demo.count({ where: { clientId: client.id, slug: { not: null } } }))) {
    return { ok: false, message: `${client.businessName} is already in your leads. Use Edit under Demo Generation.` };
  }
  if (!client) client = await saveClient(db, user.id, data.data);
  else {
    // Only empty details are filled in; what you already saved stays.
    const have = client.socialLinks as string[] | null;
    client = await db.client.update({
      where: { id: client.id },
      data: {
        email: client.email ?? data.data.email, phone: client.phone ?? data.data.phone, location: client.location ?? data.data.location,
        ...(!have?.length && { socialLinks: data.data.socialLinks }),
      },
    });
  }

  const demo = await db.demo.create({
    data: { clientId: client.id, title: `${client.businessName} redesign`.slice(0, 190), originalUrl: url || null, siteDetails: details, buildPrompt: prompt, slug: newSlug(client.businessName), ...(build && { buildStatus: "QUEUED" }) },
  });
  await db.activityLog.create({ data: { userId: user.id, clientId: client.id, action: "demo requested", detail: { name: demo.title } } });
  return done(`${client.businessName} added${build ? " and queued" : ""}. See it under Leads.`);
}

const Direct = z.object({ demoId: Id, to: z.array(z.email("Enter a valid email address.")).min(1, "Tick at least one address.").max(10), subject: z.string().trim().min(1, "Enter a subject.").max(190), body: z.string().trim().min(1, "Enter a message.").max(5000), withDemo: z.boolean(), allowRepeat: z.boolean().optional() });

/** Sends the email written in the email panel to each ticked address, as separate messages. */
export async function sendDirectAction(input: unknown): Promise<Result> {
  const user = await requireUser();
  const parsed = Direct.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  if (!mailReady()) return { ok: false, message: "Add RESEND_API_KEY (or SMTP_PASSWORD) to the .env file first." };
  const { demoId, subject, body, withDemo, allowRepeat } = parsed.data;
  const demo = await db.demo.findUnique({ where: { id: demoId }, include: { client: true, page: { select: { updatedAt: true } } } });
  if (!demo) return { ok: false, message: "That demo no longer exists." };
  const link = withDemo ? shareLink(demo, (await db.setting.findUnique({ where: { key: `uploaded:${demo.id}` } }))?.value) : null;
  if (withDemo && !link) return { ok: false, message: "The demo has no link yet. Upload it to live first, or send without the demo." };

  const brand = await loadBrand();
  const sent: string[] = [];
  const problems: string[] = [];
  for (const to of splitEmails(parsed.data.to.join(","))) {
    if (await isUnsubscribed(to)) {
      problems.push(`${to} has unsubscribed`);
      continue;
    }
    const text = composeText(body, link, brand, to, demo.client.websiteUrl ?? demo.originalUrl);
    // Serialisable, so a double click cannot send the same message twice.
    const record = await db.$transaction(async (tx) => {
      const day = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const recent = { createdAt: { gte: day }, status: { in: ["SENDING", "ACCEPTED"] as ("SENDING" | "ACCEPTED")[] } };
      // Testing only: the box on the email panel skips the identical-email check. The daily limit below still applies.
      if (!allowRepeat && (await tx.emailHistory.findFirst({ where: { ...recent, recipient: to, subject, body: text } }))) return "sent";
      if ((await tx.emailHistory.count({ where: recent })) >= DAILY_LIMIT) return "limit";
      return tx.emailHistory.create({ data: { clientId: demo.clientId, sentById: user.id, recipient: to, subject, body: text } });
    }, { isolationLevel: "Serializable" });
    if (record === "sent") {
      problems.push(`this exact email already went to ${to} today (tick "Testing: allow sending this same email again" to send it anyway)`);
      continue;
    }
    if (record === "limit") {
      problems.push(`the limit of ${DAILY_LIMIT} emails in 24 hours is reached`);
      break;
    }
    try {
      const messageId = await sendMail(to, subject, text, { html: composeHtml(body, link, brand, to, demo.client.websiteUrl ?? demo.originalUrl), unsubscribe: brand.unsubscribe });
      await db.emailHistory.update({ where: { id: record.id }, data: { status: "ACCEPTED", messageId } });
      sent.push(to);
    } catch (e) {
      const error = (e as Error).message.slice(0, 500);
      await db.emailHistory.update({ where: { id: record.id }, data: { status: "FAILED", error } });
      problems.push(`failed for ${to}: ${error}`);
    }
  }
  if (sent.length) {
    if (!demo.client.email) await db.client.update({ where: { id: demo.clientId }, data: { email: joinEmails(sent) } });
    await db.client.updateMany({ where: { id: demo.clientId, status: { in: ["NEW", "DEMO_CREATED", "PROPOSAL_READY"] } }, data: { status: "SENT" } });
    await db.activityLog.create({ data: { userId: user.id, clientId: demo.clientId, action: "email sent", detail: { name: demo.client.businessName } } });
    revalidatePath("/leads");
  }
  const at = new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  return {
    ok: !problems.length,
    message: [sent.length && `Sent: the mail server accepted the email to ${sent.join(", ")} at ${at}.`, problems.length && `Not sent: ${problems.join("; ")}.`].filter(Boolean).join(" "),
  };
}

/** Saves a lead's list of addresses; an empty list removes them all. */
export async function saveEmailsAction(demoId: string, emails: string[]): Promise<Result> {
  await requireUser();
  const value = z.array(z.string().max(200)).max(20).parse(emails).join(",");
  const problem = emailProblem(value);
  if (problem) return { ok: false, message: problem };
  const demo = await db.demo.findUnique({ where: { id: Id.parse(demoId) }, select: { clientId: true } });
  if (!demo) return { ok: false, message: "That lead no longer exists." };
  await db.client.update({ where: { id: demo.clientId }, data: { email: joinEmails([value]) || null } });
  revalidatePath("/leads");
  revalidatePath("/workflow");
  return { ok: true, message: "Addresses saved." };
}
