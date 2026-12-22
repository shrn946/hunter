"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { joinEmails, splitEmails } from "@/lib/emails";
import { mailReady } from "@/lib/mailer";
import { logged, type Schedule, scheduleKey } from "@/lib/schedule";
import { detectZone } from "@/lib/timezone";
import { nextNine, nineOnDate, validZone } from "@/lib/zone-time";
import { runDue, swap } from "@/lib/scheduler";
import type { Result } from "@/lib/studio-actions";

const Id = z.string().min(1).max(60);
const Input = z.object({
  demoId: Id,
  to: z.array(z.email("Enter a valid email address.")).min(1, "Tick at least one address.").max(10),
  subject: z.string().trim().min(1, "Enter a subject.").max(190),
  body: z.string().trim().min(1, "Enter a message.").max(5000),
  withDemo: z.boolean(),
  at: z.iso.datetime("Choose a date and time."),
  /** 9:00 AM in the recipient's own time zone: the zone, and the first day there (YYYY-MM-DD; empty means the next 9:00). `at` is then worked out here. */
  localZone: z.string().max(60).optional(),
  localDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  followUps: z.array(z.object({ days: z.number().int().min(1, "Follow-ups are at least a day apart.").max(60), subject: z.string().trim().min(1, "Enter a subject for each follow-up.").max(190), body: z.string().trim().min(1, "Enter a message for each follow-up.").max(5000) })).max(3),
});

async function load(demoId: string) {
  const row = await db.setting.findUnique({ where: { key: scheduleKey(demoId) } });
  return row ? { raw: row.value, s: JSON.parse(row.value) as Schedule } : null;
}
const done = (ok: boolean, message: string): Result => {
  revalidatePath("/leads");
  revalidatePath("/workflow"); revalidatePath("/search");
  return { ok, message };
};
const BUSY = "This email is being sent right now. Refresh in a moment.";

/** Saves a new scheduled email, or changes the one that has not gone yet. */
export async function saveScheduleAction(input: unknown): Promise<Result> {
  const user = await requireUser();
  const parsed = Input.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  const { demoId, subject, body, withDemo, followUps, localZone, localDate } = parsed.data;
  if (localZone && !validZone(localZone)) return { ok: false, message: "That time zone is not known." };
  const at = localZone ? (localDate ? nineOnDate(localZone, localDate) : nextNine(localZone)).toISOString() : parsed.data.at;
  const to = splitEmails(joinEmails(parsed.data.to));
  const time = Date.parse(at);
  if (time < Date.now() - 60_000) return { ok: false, message: "That time has passed. Choose a later one." };
  if (time > Date.now() + 366 * 24 * 60 * 60_000) return { ok: false, message: "Choose a date within a year." };
  if (!mailReady()) return { ok: false, message: "Email is not set up here: add RESEND_API_KEY (or the SMTP settings) first." };
  if (!(await db.demo.findUnique({ where: { id: demoId }, select: { id: true } }))) return { ok: false, message: "That lead no longer exists." };
  if (await db.setting.findFirst({ where: { key: { in: to.map((e) => `unsub:${e}`) } } })) return { ok: false, message: "One of those addresses has unsubscribed. Untick it." };

  const old = await load(demoId);
  if (old?.s.status === "SENDING") return { ok: false, message: BUSY };
  // A partly sent message that is only being retimed keeps track of who already has it.
  const same = old && old.s.status === "FAILED" && old.s.subject === subject && old.s.body === body;
  const next: Schedule = {
    demoId, userId: user.id, to, subject, body, withDemo, at, followUps, ...(localZone && { localZone }), ...(old?.s.paused && { paused: true }),
    // Changing an email that is still waiting keeps its place in the sequence.
    step: old && (old.s.status === "SCHEDULED" || old.s.status === "FAILED") ? (old.s.step ?? 0) : 0,
    created: same ? old.s.created : new Date().toISOString(), sent: same ? old.s.sent : [], status: "SCHEDULED",
    log: logged(old?.s ?? ({ log: [] } as unknown as Schedule), old?.s.status === "SCHEDULED" ? "Changed" : "Scheduled"),
  };
  const key = scheduleKey(demoId);
  if (!old) await db.setting.create({ data: { key, value: JSON.stringify(next) } });
  else if (!(await swap(db, key, old.raw, next))) return { ok: false, message: BUSY };
  return done(true, "Email scheduled. It will be sent without this page being open.");
}

export async function cancelScheduleAction(demoId: string): Promise<Result> {
  await requireUser();
  const old = await load(Id.parse(demoId));
  if (!old || !["SCHEDULED", "FAILED"].includes(old.s.status)) return done(false, "There is nothing to cancel.");
  const cancelled = await swap(db, scheduleKey(demoId), old.raw, { ...old.s, status: "CANCELLED", error: undefined, log: logged(old.s, "Cancelled") });
  return done(cancelled, cancelled ? "Cancelled. Nothing will be sent." : BUSY);
}

/** Sends a failed one again now, only to the addresses that do not have it. */
export async function retryScheduleAction(demoId: string): Promise<Result> {
  await requireUser();
  const old = await load(Id.parse(demoId));
  if (old?.s.status !== "FAILED") return done(false, "There is nothing to retry.");
  if (!mailReady()) return done(false, "Email is not set up here.");
  if (!(await swap(db, scheduleKey(demoId), old.raw, { ...old.s, status: "SCHEDULED", at: new Date().toISOString(), error: undefined, log: logged(old.s, "Retry") }))) return done(false, BUSY);
  await runDue(db, demoId);
  const after = (await load(demoId))?.s;
  const went = !!after && (after.status === "SENT" || (after.step ?? 0) > (old.s.step ?? 0));
  return done(went, went ? "Sent." : `Not sent: ${after?.error ?? "it is waiting and will be tried again."}`);
}

/** Holds the waiting email and its follow-ups while the client is in touch, or lets them go on. */
export async function pauseScheduleAction(demoId: string, paused: boolean): Promise<Result> {
  await requireUser();
  const old = await load(Id.parse(demoId));
  if (old?.s.status !== "SCHEDULED") return done(false, "There is nothing waiting to pause.");
  // After a long pause the next email does not go the moment it is resumed.
  const late = !paused && Date.parse(old.s.at) < Date.now();
  const next: Schedule = { ...old.s, paused, ...(late && { at: new Date(Date.now() + 60 * 60_000).toISOString() }), log: logged(old.s, paused ? "Paused: the client is in touch" : late ? "Resumed: next email in an hour" : "Resumed") };
  if (!(await swap(db, scheduleKey(demoId), old.raw, next))) return done(false, BUSY);
  return done(true, paused ? "Paused. Nothing more is sent until you resume." : "Resumed.");
}

/** The time zone of the lead's business, from its address, phone number and website. */
export async function detectZoneAction(demoId: string): Promise<{ ok: boolean; zone?: string; label?: string; sure?: boolean }> {
  await requireUser();
  const demo = await db.demo.findUnique({ where: { id: Id.parse(demoId) }, include: { client: { select: { location: true, phone: true, websiteUrl: true } } } });
  if (!demo) return { ok: false };
  const analysis = demo.client.websiteUrl ? await db.siteAnalysis.findFirst({ where: { websiteUrl: demo.client.websiteUrl, status: "DONE" }, orderBy: { createdAt: "desc" }, select: { design: true } }) : null;
  const place = (analysis?.design as { location?: string } | null)?.location ?? "";
  const found = detectZone({ location: [demo.client.location, place].filter(Boolean).join(", "), phone: demo.client.phone, website: demo.client.websiteUrl ?? demo.originalUrl });
  return found ? { ok: true, ...found } : { ok: false };
}
