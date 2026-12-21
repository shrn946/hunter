// ContactOut: work emails and phones of the people who run a business, found from its website address.
// Each call uses ContactOut credits (1 search credit per person returned, 1 more for each with an email or phone), so Search asks for it only on request.
import { getKey } from "./keys";

type Profile = { title?: string; contact_info?: { work_emails?: string[]; emails?: string[]; phones?: string[]; work_email_status?: Record<string, string> } };
export type Reached = { email: string; phone: string };

/** The best work email and a phone for the business at this website, or nothing. */
export async function contactOutFor(website: string, name: string): Promise<Reached | null> {
  const key = getKey("CONTACTOUT_API_KEY");
  if (!key) return null;
  let domain = "";
  try {
    domain = new URL(website).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
  const res = await fetch(`https://api.contactout.com/v1/people/decision-makers?${new URLSearchParams({ domain, name, reveal_info: "true" })}`, { headers: { token: key, accept: "application/json" }, signal: AbortSignal.timeout(30_000) });
  if (res.status === 404) return null;
  const body = (await res.json().catch(() => ({}))) as { profiles?: Record<string, Profile>; message?: string };
  if (!res.ok) throw new Error(`ContactOut: ${body.message ?? `status ${res.status}`}`);
  const emails: { value: string; verified: boolean }[] = [];
  let phone = "";
  for (const p of Object.values(body.profiles ?? {})) {
    const info = p.contact_info;
    for (const e of info?.work_emails ?? info?.emails ?? []) emails.push({ value: e.toLowerCase(), verified: info?.work_email_status?.[e] === "Verified" });
    phone ||= info?.phones?.[0] ?? "";
  }
  const best = emails.find((e) => e.verified) ?? emails[0];
  return best || phone ? { email: best?.value ?? "", phone } : null;
}
