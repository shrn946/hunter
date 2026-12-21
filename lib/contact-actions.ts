"use server";

import { revalidatePath } from "next/cache";
import { analyzeSite } from "@/lib/analyze";
import { requireUser } from "@/lib/auth";
import type { Candidate } from "@/lib/lead-search";
import { db } from "@/lib/db";
import { emailProblem, joinEmails, splitEmails } from "@/lib/emails";
import { readPhones, joinPhones } from "@/lib/phones";
import type { SavedSearch } from "@/lib/search-history";
import type { Result } from "@/lib/studio-actions";
import { toUrl } from "@/lib/urls";
import { WA, whatsappNumber } from "@/lib/whatsapp";

const norm = (s: string) => s.toLowerCase().replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
const SPLIT = /[,;|\n]| or /i;
const phoneOk = (p: string) => /^[+\d][\d\s().\-]{5,}$/.test(p) && p.replace(/\D/g, "").length >= 7 && p.replace(/\D/g, "").length <= 15;

export type RecPhone = { text: string; number: string; type: string; whatsapp: "yes" | "no" | "site" | "" };
export type RecContact = { email: string; phone: string; phones: RecPhone[] };

/** Each phone of a record, tidied, with what is known about WhatsApp (your mark first). */
async function phonesOf(phone: string, hints: string): Promise<RecPhone[]> {
  const marks = new Map((await db.setting.findMany({ where: { key: { startsWith: WA } } })).map((m) => [m.key.slice(WA.length), m.value]));
  return readPhones(phone, hints).map((p) => {
    const m = p.number ? marks.get(p.number) : undefined;
    return { ...p, whatsapp: m === "yes" || m === "no" ? m : "" };
  });
}
export async function contactView(email: string, phone: string, hints: string): Promise<RecContact> {
  return { email, phone, phones: await phonesOf(phone, hints) };
}

/** Changes a business in every saved search that holds it (found by website, else by name). Returns what the first copy holds now. */
async function change(website: string, name: string, fn: (r: Candidate) => void): Promise<Candidate | null> {
  const key = norm(website || name);
  let first: Candidate | null = null;
  for (const row of await db.setting.findMany({ where: { key: { startsWith: "search:" } } })) {
    const saved = JSON.parse(row.value) as SavedSearch;
    let touched = false;
    for (const r of saved.results) {
      if (norm(r.website || r.name) !== key) continue;
      fn(r);
      first ??= r;
      touched = true;
    }
    if (touched && Buffer.byteLength(JSON.stringify(saved)) <= 64_000) await db.setting.update({ where: { key: row.key }, data: { value: JSON.stringify(saved) } });
  }
  revalidatePath("/search");
  return first;
}
const hintsOf = (r: { website: string; address?: string; country?: string }) => `${r.address ?? ""} ${r.country ?? ""} ${r.website}`;

/** Adds an email or phone to a business in the saved searches. The client list changes only when you press "Update client list". */
export async function addRecordContactAction(website: string, name: string, kind: "email" | "phone", value: string): Promise<Result & { contact?: RecContact }> {
  await requireUser();
  const text = value.trim().slice(0, 300);
  if (kind === "email") {
    const bad = emailProblem(text);
    if (bad || !splitEmails(text).length) return { ok: false, message: bad || "Enter an email address." };
  } else if (!phoneOk(text)) return { ok: false, message: `"${text.slice(0, 40)}" is not a phone number.` };
  const r = await change(website, name, (c) => {
    if (kind === "email") c.email = joinEmails([c.email ?? "", text]);
    else c.phone = [c.phone, text].filter(Boolean).join(", ");
  });
  if (!r) return { ok: false, message: "That record is not in a saved search any more." };
  return { ok: true, message: "Saved.", contact: await contactView(r.email ?? "", r.phone, hintsOf(r)) };
}

/** Takes one email or phone off a business in the saved searches. */
export async function removeRecordContactAction(website: string, name: string, kind: "email" | "phone", value: string): Promise<Result & { contact?: RecContact }> {
  await requireUser();
  const digits = (p: string) => p.replace(/\D/g, "").slice(-9);
  const r = await change(website, name, (c) => {
    if (kind === "email") c.email = splitEmails(c.email ?? "").filter((e) => e.toLowerCase() !== value.toLowerCase()).join(", ");
    else c.phone = c.phone.split(SPLIT).map((p) => p.trim()).filter((p) => p && digits(p) !== digits(value)).join(", ");
  });
  if (!r) return { ok: false, message: "That record is not in a saved search any more." };
  return { ok: true, message: "Removed.", contact: await contactView(r.email ?? "", r.phone, hintsOf(r)) };
}

/** Reads the website for a WhatsApp number, marks the numbers it matches, and keeps one it lists that the record did not have. */
export async function checkRecordWhatsAppAction(website: string, name: string): Promise<Result & { contact?: RecContact }> {
  await requireUser();
  const url = toUrl(website);
  if (!url) return { ok: false, message: "This business has no website to read." };
  let links: string[] = [];
  try {
    links = (await analyzeSite(url)).socialLinks;
  } catch (e) {
    return { ok: false, message: `The website could not be read: ${(e as Error).message.slice(0, 120)}` };
  }
  const found = [...new Set(links.map((l) => l.match(/wa\.me\/\+?(\d{8,15})|[?&]phone=\+?(\d{8,15})/i)).filter((m): m is RegExpMatchArray => !!m).map((m) => m[1] || m[2]))];
  const matched: string[] = [], added: string[] = [];
  const r = await change(website, name, (c) => {
    const mine = c.phone.split(SPLIT).map((p) => p.trim()).filter(Boolean).map((p) => whatsappNumber(p, hintsOf(c))).filter(Boolean);
    for (const n of found) {
      const same = mine.find((m) => m === n || m.slice(-9) === n.slice(-9));
      if (same) { if (!matched.includes(`+${same}`)) matched.push(`+${same}`); }
      else if (!added.includes(`+${n}`)) { added.push(`+${n}`); c.phone = [c.phone, `+${n}`].filter(Boolean).join(", "); }
    }
  });
  for (const n of found) {
    const mark = WA + (matched.map((m) => m.slice(1)).find((m) => m.slice(-9) === n.slice(-9)) ?? n);
    await db.setting.upsert({ where: { key: mark }, create: { key: mark, value: "yes" }, update: { value: "yes" } });
  }
  if (!found.length) return { ok: true, message: "No WhatsApp number was found on the website. WhatsApp has no public check, so open each number with the WhatsApp icon and mark what you see.", contact: r ? await contactView(r.email ?? "", r.phone, hintsOf(r)) : undefined };
  return { ok: true, message: [matched.length && `${matched.join(", ")} found as WhatsApp on the website.`, added.length && `${added.join(", ")} added: the website lists it for WhatsApp.`].filter(Boolean).join(" "), contact: r ? await contactView(r.email ?? "", r.phone, hintsOf(r)) : undefined };
}

/** Copies the emails and phones now on a record into the client with that website, and takes off the ones you removed from the record. */
export async function updateClientFromRecordAction(website: string, email: string, phone: string, removedEmails: string[] = [], removedPhones: string[] = []): Promise<Result> {
  await requireUser();
  const url = toUrl(website);
  const client = url ? await db.client.findFirst({ where: { websiteUrl: url } }) : null;
  if (!client) return { ok: false, message: "This business is not in your client list." };
  const drop = new Set(removedEmails.map((e) => e.toLowerCase()));
  const digits = (p: string) => p.replace(/\D/g, "").slice(-9);
  const dropPhones = new Set(removedPhones.map(digits));
  const emails = splitEmails(joinEmails([client.email ?? "", email])).filter((e) => !drop.has(e.toLowerCase())).join(", ");
  const phones = joinPhones(readPhones([client.phone ?? "", phone].filter(Boolean).join(", "), `${client.location ?? ""} ${url}`).filter((p) => !dropPhones.has(digits(p.text))));
  if (emails.length > 400 || phones.length > 190) return { ok: false, message: "Too many addresses or numbers for one client: remove some first." };
  await db.client.update({ where: { id: client.id }, data: { email: emails, phone: phones } });
  revalidatePath("/workflow"); revalidatePath("/search");
  return { ok: true, message: `Updated ${client.businessName}.` };
}
