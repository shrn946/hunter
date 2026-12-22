// Sends scheduled emails that are due. Safe to run from several places at once: each email is claimed
// in the database first, and an address that already has it is skipped.
import { nineAfterDays } from "./zone-time";
import { randomUUID } from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import { brandFrom } from "./brand-data";
import { composeHtml, composeText } from "./email-design";
import { mailReady, sendMail } from "./mailer";
import { DAILY_LIMIT, shareLink } from "./outreach";
import { ANSWERED, logged, SCHEDULE, type Schedule, scheduleKey, stepName } from "./schedule";

/** Replaces the row only if nobody else changed it since it was read. */
export async function swap(db: PrismaClient, key: string, old: string, next: Schedule) {
  return (await db.setting.updateMany({ where: { key, value: old }, data: { value: JSON.stringify({ ...next, rev: randomUUID() }) } })).count === 1;
}

/** `only`: one lead, for "Retry now". Returns how many emails were handled. */
export async function runDue(db: PrismaClient, only?: string) {
  // Without a mail service here, leave them for a process that has one.
  if (!mailReady()) return 0;
  const rows = await db.setting.findMany({ where: { key: only ? scheduleKey(only) : { startsWith: SCHEDULE } } });
  let handled = 0;
  for (const row of rows) {
    const s = JSON.parse(row.value) as Schedule;
    const now = Date.now();
    if (s.status === "SENDING" && now - Date.parse(s.claimedAt ?? s.at) > 15 * 60_000) {
      const error = "Sending was interrupted. Retry sends only to addresses that do not have it yet.";
      await swap(db, row.key, row.value, { ...s, status: "FAILED", error, log: logged(s, error) });
      continue;
    }
    if (s.status !== "SCHEDULED" || s.paused || Date.parse(s.at) > now) continue;
    const claimed: Schedule = { ...s, status: "SENDING", claimedAt: new Date().toISOString() };
    if (!(await swap(db, row.key, row.value, claimed))) continue;
    let done: Schedule;
    try {
      done = await deliver(db, claimed);
    } catch (e) {
      const error = (e as Error).message.slice(0, 300);
      done = { ...claimed, status: "FAILED", error, log: logged(claimed, `Failed: ${error}`) };
    }
    await db.setting.update({ where: { key: row.key }, data: { value: JSON.stringify(done) } });
    console.log(`scheduled email ${s.demoId}: ${done.status}${done.error ? ` (${done.error})` : ""}`);
    handled++;
  }
  return handled;
}

async function deliver(db: PrismaClient, s: Schedule): Promise<Schedule> {
  const fail = (error: string): Schedule => ({ ...s, status: "FAILED", error, log: logged(s, `Failed: ${error}`) });
  const demo = await db.demo.findUnique({ where: { id: s.demoId }, include: { client: true, page: { select: { updatedAt: true } } } });
  if (!demo) return fail("This lead was deleted.");
  if (s.step && ANSWERED.includes(demo.client.status)) return { ...s, status: "CANCELLED", error: undefined, followUps: [], log: logged(s, "Follow-ups stopped: the lead has answered.") };
  const link = s.withDemo ? shareLink(demo, (await db.setting.findUnique({ where: { key: `uploaded:${demo.id}` } }))?.value) : null;
  if (s.withDemo && !link) return fail("The demo has no link any more. Upload it to live, or send without the demo.");

  const brand = await brandFrom(db);
  const sent = [...s.sent];
  const problems: string[] = [];
  const gone: string[] = [];
  let state = s;
  const note = (text: string) => (state = { ...state, log: logged(state, text) });
  let limited = false;
  for (const to of s.to) {
    if (sent.includes(to)) continue;
    if (await db.setting.findUnique({ where: { key: `unsub:${to}` } })) {
      gone.push(`${to} has unsubscribed`);
      continue;
    }
    const text = composeText(s.body, link, brand, to, demo.client.websiteUrl ?? demo.originalUrl);
    const record = await db.$transaction(async (tx) => {
      if (await tx.emailHistory.findFirst({ where: { recipient: to, subject: s.subject, body: text, createdAt: { gte: new Date(s.created) }, status: { in: ["SENDING", "ACCEPTED"] } } })) return "sent";
      const day = new Date(Date.now() - 24 * 60 * 60 * 1000);
      if ((await tx.emailHistory.count({ where: { createdAt: { gte: day }, status: { in: ["SENDING", "ACCEPTED"] } } })) >= DAILY_LIMIT) return "limit";
      return tx.emailHistory.create({ data: { clientId: demo.clientId, sentById: s.userId, recipient: to, subject: s.subject, body: text } });
    }, { isolationLevel: "Serializable" });
    if (record === "sent") {
      sent.push(to);
      continue;
    }
    if (record === "limit") {
      limited = true;
      break;
    }
    try {
      const messageId = await sendMail(to, s.subject, text, { html: composeHtml(s.body, link, brand, to, demo.client.websiteUrl ?? demo.originalUrl), unsubscribe: brand.unsubscribe });
      await db.emailHistory.update({ where: { id: record.id }, data: { status: "ACCEPTED", messageId } });
      sent.push(to);
      note(`Sent to ${to}`);
    } catch (e) {
      const error = (e as Error).message.slice(0, 500);
      await db.emailHistory.update({ where: { id: record.id }, data: { status: "FAILED", error } });
      problems.push(`${to}: ${error}`);
      note(`Failed for ${to}: ${error}`);
    }
  }
  if (sent.length > s.sent.length) {
    await db.client.updateMany({ where: { id: demo.clientId, status: { in: ["NEW", "DEMO_CREATED", "PROPOSAL_READY"] } }, data: { status: "SENT" } });
    await db.activityLog.create({ data: { userId: s.userId, clientId: demo.clientId, action: "email sent", detail: { name: demo.client.businessName } } });
  }
  if (limited) {
    note(`The limit of ${DAILY_LIMIT} emails in 24 hours is reached: trying again in an hour.`);
    return { ...state, sent, status: "SCHEDULED", at: new Date(Date.now() + 60 * 60_000).toISOString(), error: undefined };
  }
  // Someone who unsubscribed is left out; the others still get theirs.
  if (problems.length || !sent.length) {
    const error = [...problems, ...gone].join("; ").slice(0, 600) || "Nobody to send to.";
    note(`Not sent: ${error}`);
    return { ...state, sent, status: "FAILED", error };
  }
  if (gone.length) note(`Left out: ${gone.join("; ")}`);
  const [next, ...rest] = state.followUps ?? [];
  if (!next) return { ...state, sent, status: "SENT", error: undefined, byHand: !!state.step };
  const step = (state.step ?? 0) + 1;
  // With a local zone the follow-up goes at 9:00 AM there, this many days on by their calendar.
  const at = (state.localZone ? nineAfterDays(state.localZone, next.days) : new Date(Date.now() + next.days * 24 * 60 * 60_000)).toISOString();
  note(`${stepName(step - 1)} sent. ${stepName(step)} in ${next.days} days${state.localZone ? " at 9:00 AM their time" : ""}.`);
  return { ...state, status: "SCHEDULED", error: undefined, step, at, created: new Date().toISOString(), sent: [], subject: next.subject, body: next.body, followUps: rest };
}
