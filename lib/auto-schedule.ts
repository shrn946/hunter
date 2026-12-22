import { db } from "@/lib/db";
import { splitEmails } from "@/lib/emails";
import { mailReady } from "@/lib/mailer";
import { logged, type Schedule, scheduleKey } from "@/lib/schedule";
import { detectZone } from "@/lib/timezone";
import { nextNine } from "@/lib/zone-time";

/** Setting for automatic scheduling. On unless you switch it off in Settings. */
export const AUTO_KEY = "auto-schedule";
export const autoOn = async () => (await db.setting.findUnique({ where: { key: AUTO_KEY } }))?.value !== "off";

/**
 * After a business's email is written, and only while the Settings switch is on, books it for 9:00 AM
 * (the recipient's time, daylight saving included). It books nothing when the place is not certain,
 * the address has unsubscribed, mail is not set up, or something is already booked. Each skip is logged.
 */
export async function autoSchedule(proposalId: string): Promise<string> {
  if (!(await autoOn())) return "off";
  const p = await db.proposal.findUnique({ where: { id: proposalId }, include: { client: true, demo: true } });
  if (!p?.demo) return "no lead";
  const skip = async (why: string) => {
    await db.activityLog.create({ data: { clientId: p.clientId, action: "auto-schedule skipped", detail: { name: p.client.businessName, why } } });
    return why;
  };
  if (!mailReady()) return skip("email is not set up");
  const key = scheduleKey(p.demo.id);
  const old = await db.setting.findUnique({ where: { key } });
  if (old && ["SCHEDULED", "SENDING", "SENT"].includes((JSON.parse(old.value) as Schedule).status)) return skip("already scheduled or sent");
  const all = splitEmails(p.client.email);
  const blocked = new Set((await db.setting.findMany({ where: { key: { in: all.map((e) => `unsub:${e}`) } }, select: { key: true } })).map((r) => r.key.slice(6)));
  const to = all.filter((e) => !blocked.has(e)).slice(0, 3);
  if (!to.length) return skip("no usable email address");
  const analysis = p.client.websiteUrl ? await db.siteAnalysis.findFirst({ where: { websiteUrl: p.client.websiteUrl, status: "DONE" }, orderBy: { createdAt: "desc" }, select: { design: true } }) : null;
  const place = (analysis?.design as { location?: string } | null)?.location ?? "";
  const zone = detectZone({ location: [p.client.location, place].filter(Boolean).join(", "), phone: p.client.phone, website: p.client.websiteUrl ?? p.demo.originalUrl });
  if (!zone?.sure) return skip(zone ? `time zone not certain (${zone.label})` : "time zone unknown");
  if (!p.subject.trim() || !p.body.trim()) return skip("empty email");
  const s: Schedule = {
    demoId: p.demo.id, userId: p.authorId ?? (await db.user.findFirst({ select: { id: true } }))?.id ?? "", to,
    subject: p.subject, body: p.body, withDemo: false, at: nextNine(zone.zone).toISOString(), localZone: zone.zone,
    created: new Date().toISOString(), sent: [], status: "SCHEDULED", step: 0,
    log: logged({ log: [] } as unknown as Schedule, `Scheduled automatically for 9:00 AM in ${zone.label}`),
  };
  if (!s.userId) return skip("no user");
  await db.setting.upsert({ where: { key }, create: { key, value: JSON.stringify(s) }, update: { value: JSON.stringify(s) } });
  await db.activityLog.create({ data: { clientId: p.clientId, action: "auto-scheduled", detail: { name: p.client.businessName, at: s.at, zone: zone.zone } } });
  return "scheduled";
}
