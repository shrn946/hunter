"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { optionsKey, TYPES, type DemoOptions, type DemoType } from "@/lib/demo-options";
import { MODEL_ID } from "@/lib/models";
import { installedSkills } from "@/lib/design-skills";
import { flowKey, type Flow } from "@/lib/flow";
import { leadKey, newSlug } from "@/lib/import";
import { STUDIO } from "@/lib/mode";
import { appendLeads, readSource, saveSource, type SourceRow } from "@/lib/source-file";
import { searchLeads, type Candidate } from "@/lib/lead-search";
import { savedSearches, saveSearch } from "@/lib/search-history";
import { loadKeys } from "@/lib/keys";
import { parseRows } from "@/lib/import-parse";
import { uploadDemo } from "@/lib/live";
import { STOPPED } from "@/lib/demo-options";
import { toUrl, urlKey } from "@/lib/urls";

export type Result = { ok: boolean; message: string };

const Keys = z.array(z.string().max(600)).min(1).max(100);
const local = { ok: false, message: "Local Machine Required: run this on your own computer." };

/** The rows are read from the file again here; the page only sends their keys. */
const chosenRows = (keys: string[]) => {
  const wanted = new Set(keys);
  return readSource().rows.filter((r) => wanted.has(r.key) && r.url);
};

/** The lead behind each row, created the first time the row is used. */
async function ensureDemos(rows: SourceRow[]) {
  const clients = await db.client.findMany({ select: { id: true, businessName: true, websiteUrl: true, phone: true, demos: { orderBy: { createdAt: "asc" }, select: { id: true, slug: true, buildStatus: true } } } });
  const byKey = new Map(clients.map((c) => [leadKey(c.businessName, c.websiteUrl, c.phone), c]));
  const out: { id: string; buildStatus: string }[] = [];
  for (const row of rows) {
    const client = byKey.get(row.key) ?? { ...(await db.client.create({ data: { businessName: row.businessName.trim(), websiteUrl: row.url || null, email: row.email.toLowerCase() || null, phone: row.phone || null, location: row.location || null, socialLinks: row.socialLinks.split(/\s+/).filter(Boolean) } })), demos: [] };
    let demo = client.demos.find((d) => d.slug) ?? client.demos[0];
    if (!demo) demo = await db.demo.create({ data: { clientId: client.id, title: `${row.businessName.trim()} redesign`.slice(0, 190), originalUrl: row.url || null, slug: newSlug(row.businessName) }, select: { id: true, slug: true, buildStatus: true } });
    else if (!demo.slug) await db.demo.update({ where: { id: demo.id }, data: { slug: newSlug(row.businessName) } });
    out.push(demo);
  }
  return out;
}

async function mark(demoId: string, flow: Omit<Flow, "at">) {
  const value = JSON.stringify({ ...flow, at: new Date().toISOString() } satisfies Flow);
  await db.setting.upsert({ where: { key: flowKey(demoId) }, create: { key: flowKey(demoId), value }, update: { value } });
}

/** Analyse the websites, collect the contact details and write the proposals. */
export async function analyzeRowsAction(keys: string[]): Promise<Result> {
  const user = await requireUser();
  if (!STUDIO) return local;
  const parsed = Keys.safeParse(keys);
  if (!parsed.success) return { ok: false, message: "Select between 1 and 100 businesses." };
  const rows = chosenRows(parsed.data);
  if (!rows.length) return { ok: false, message: "None of those have a website to analyse." };
  for (const demo of await ensureDemos(rows)) await mark(demo.id, { demo: false, fresh: true, userId: user.id });
  await db.activityLog.create({ data: { userId: user.id, action: "proposals requested", detail: { businesses: rows.length } } });
  revalidatePath("/workflow");
  return { ok: true, message: `Started ${rows.length} website${rows.length > 1 ? "s" : ""}. The table updates as each step finishes.` };
}

const Build = z.object({ key: z.string().max(600), type: z.enum(Object.keys(TYPES) as [DemoType]), skill: z.string().max(60), model: z.union([z.literal(""), z.string().regex(MODEL_ID)]), prompt: z.string().trim().max(4000), fresh: z.boolean() });

/** Builds (or changes) one demo with the choices from the prompt screen, then rewrites its proposal. */
export async function buildDemoAction(input: unknown): Promise<Result> {
  const user = await requireUser();
  if (!STUDIO) return local;
  const parsed = Build.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Check the choices and keep the instructions under 4000 characters." };
  const { key, type, skill, model, prompt, fresh } = parsed.data;
  if (skill && !installedSkills().includes(skill)) return { ok: false, message: "That design skill is not installed." };
  const rows = chosenRows([key]);
  if (!rows.length) return { ok: false, message: "That business is no longer in the file, or has no website." };
  const [demo] = await ensureDemos(rows);
  if (demo.buildStatus === "QUEUED" || demo.buildStatus === "BUILDING") return { ok: false, message: "This demo is already being built." };

  const value = JSON.stringify({ type, skill, model, fresh } satisfies DemoOptions);
  await db.setting.upsert({ where: { key: optionsKey(demo.id) }, create: { key: optionsKey(demo.id), value }, update: { value } });
  await db.demo.update({ where: { id: demo.id }, data: { buildPrompt: prompt } });
  await mark(demo.id, { demo: true, build: true, userId: user.id });
  await db.activityLog.create({ data: { userId: user.id, action: "demo requested", detail: { name: rows[0].businessName } } });
  revalidatePath("/workflow");
  return { ok: true, message: "Demo started. You can leave this screen; it keeps going." };
}

/** Stops whatever is waiting or running for these businesses: analysis, demo and proposal. */
export async function stopRowsAction(keys: string[]): Promise<Result> {
  await requireUser();
  if (!STUDIO) return local;
  const parsed = Keys.safeParse(keys);
  if (!parsed.success) return { ok: false, message: "Nothing to stop." };
  const rows = chosenRows(parsed.data);
  const demos = await ensureDemos(rows);
  const id = { in: demos.map((d) => d.id) };
  await db.setting.deleteMany({ where: { key: { in: demos.map((d) => flowKey(d.id)) } } });
  const wanted = new Set(rows.map((r) => urlKey(r.url)));
  const running = await db.siteAnalysis.findMany({ where: { status: { in: ["QUEUED", "RUNNING"] } }, select: { id: true, websiteUrl: true } });
  await db.siteAnalysis.updateMany({ where: { id: { in: running.filter((a) => wanted.has(urlKey(a.websiteUrl))).map((a) => a.id) } }, data: { status: "FAILED", step: null, finishedAt: new Date(), error: STOPPED } });
  const building = { id, buildStatus: { in: ["QUEUED" as const, "BUILDING" as const] } };
  await db.demo.updateMany({ where: { ...building, page: { isNot: null } }, data: { buildStatus: "DONE" } });
  await db.demo.updateMany({ where: building, data: { buildStatus: "NONE" } });
  await db.proposal.updateMany({ where: { demoId: id, status: "QUEUED" }, data: { status: "FAILED", error: STOPPED } });
  revalidatePath("/workflow");
  return { ok: true, message: "Stopped." };
}

/** Saves an uploaded spreadsheet into raw/. */
export async function uploadFileAction(form: FormData): Promise<Result> {
  await requireUser();
  if (!STUDIO) return local;
  const file = form.get("file");
  if (!(file instanceof File) || !file.size) return { ok: false, message: "Choose a file first." };
  if (file.size > 9 * 1024 * 1024) return { ok: false, message: "That file is larger than 9 MB." };
  try {
    const name = saveSource(file.name, Buffer.from(await file.arrayBuffer()));
    revalidatePath("/workflow");
    return { ok: true, message: `Saved as ${name}. Press "Search New Leads" to add its leads.` };
  } catch (e) {
    return { ok: false, message: (e as Error).message.slice(0, 200) };
  }
}

/** Reads every file in raw/ and adds the businesses that are not leads yet. */
export async function searchLeadsAction(): Promise<Result> {
  const user = await requireUser();
  if (!STUDIO) return local;
  const source = readSource();
  if (!source.files.length) return { ok: false, message: source.errors[0] ?? "No Excel or CSV file yet. Upload one first." };
  const clients = await db.client.findMany({ select: { businessName: true, websiteUrl: true, phone: true } });
  const have = new Set(clients.map((c) => leadKey(c.businessName, c.websiteUrl, c.phone)));
  const fresh = source.rows.filter((r) => !have.has(r.key));
  await ensureDemos(fresh);
  if (fresh.length) await db.activityLog.create({ data: { userId: user.id, action: "leads imported", detail: { businesses: fresh.length } } });
  revalidatePath("/workflow");
  const skipped = source.rows.length - fresh.length + source.duplicates;
  return { ok: !source.errors.length, message: `Read ${source.files.length} file${source.files.length > 1 ? "s" : ""}: ${fresh.length} new lead${fresh.length === 1 ? "" : "s"} added, ${skipped} duplicate${skipped === 1 ? "" : "s"} skipped.${source.errors.length ? ` ${source.errors.join(" ")}` : ""}` };
}

/** Puts a demo's public link online, so it can go in the proposal. */
export async function publishDemoAction(key: string): Promise<Result> {
  const user = await requireUser();
  if (!STUDIO) return local;
  const rows = chosenRows([z.string().max(600).parse(key)]);
  if (!rows.length) return { ok: false, message: "That business is no longer in the files." };
  const [demo] = await ensureDemos(rows);
  try {
    const link = await uploadDemo(db, user.id, demo.id);
    revalidatePath("/workflow");
    return { ok: true, message: `Published: ${link}` };
  } catch (e) {
    return { ok: false, message: `Not published: ${(e as Error).message.replace(/mysql:\/\/\S+/g, "").slice(0, 200)}` };
  }
}

const Query = z.object({ what: z.string().trim().min(2).max(100), where: z.string().trim().max(300), amount: z.union([z.literal(5), z.literal(20), z.literal(40), z.literal(60)]), maps: z.boolean(), web: z.boolean(), add: z.boolean() });

export type Found = Candidate & { have: boolean };

/** Tells whether a business is in the list already, by website or else by name and phone. */
async function knownLeads() {
  const clients = await db.client.findMany({ select: { businessName: true, websiteUrl: true, phone: true } });
  const host = (url: string) => urlKey(url).split("/")[0];
  const keys = new Set(clients.map((c) => leadKey(c.businessName, c.websiteUrl, c.phone)));
  const hosts = new Set(clients.map((c) => host(c.websiteUrl ?? "")).filter(Boolean));
  for (const r of readSource().rows) {
    keys.add(r.key);
    if (r.url) hosts.add(host(r.url));
  }
  return (name: string, website: string, phone: string) => (website ? hosts.has(host(website)) : keys.has(leadKey(name, "", phone)));
}

/** Puts new businesses in the main list, without analyzing them. Returns how many were new. */
async function addNew(userId: string, leads: { name: string; website: string; phone: string; address: string }[]) {
  const have = await knownLeads();
  const fresh = leads.map((l) => ({ ...l, name: l.name.trim().slice(0, 190), website: toUrl(l.website) || "", phone: l.phone.slice(0, 60), address: l.address.slice(0, 190) })).filter((l) => l.name && !have(l.name, l.website, l.phone));
  if (!fresh.length) return 0;
  // On this computer they also go into a spreadsheet in raw/, so Clients lists them. The live site has no files.
  if (STUDIO) appendLeads(fresh);
  const rows = parseRows([["Name", "Phone", "Domain", "Address"], ...fresh.map((l) => [l.name, l.phone, l.website, l.address])]).map((row): SourceRow => {
    const url = toUrl(row.websiteUrl);
    return { ...row, url, key: leadKey(row.businessName, url, row.phone), from: ["search"] };
  });
  await ensureDemos(rows);
  await db.activityLog.create({ data: { userId, action: "leads added from search", detail: { businesses: fresh.length } } });
  revalidatePath("/workflow");
  revalidatePath("/leads");
  return fresh.length;
}

const withHave = async (results: Candidate[]) => {
  const have = await knownLeads();
  return results.map((r) => ({ ...r, have: have(r.name, r.website, r.phone) }));
};

/** Looks for new businesses and saves the search. With `add`, the new ones go straight into the list. */
export async function findLeadsAction(input: unknown): Promise<Result & { results: Found[] }> {
  const user = await requireUser();
  const parsed = Query.safeParse(input);
  if (!parsed.success || !(parsed.data.maps || parsed.data.web)) return { ok: false, message: "Say what to look for, and pick at least one source.", results: [] };
  const { what, where, amount, add, ...use } = parsed.data;
  await loadKeys(db);
  const { results, notes } = await searchLeads(what, where, amount, use);
  if (results.length) await saveSearch(db, what, where, results);
  const added = add ? await addNew(user.id, results) : 0;
  revalidatePath("/search");
  const message = [`${results.length} businesses found.`, add && `${added} new added to ${STUDIO ? "Clients" : "Leads"}.`, ...notes].filter(Boolean).join(" ");
  return { ok: !notes.length, message, results: await withHave(results) };
}

/** Shows a saved search again. Nothing is searched, so no credit is used. */
export async function openSearchAction(id: string): Promise<Result & { results: Found[] }> {
  await requireUser();
  const saved = (await savedSearches(db)).find((s) => s.id === id);
  if (!saved) return { ok: false, message: "That search is no longer saved.", results: [] };
  return { ok: true, message: `Saved search: ${saved.what} in ${saved.where}. No search credit used.`, results: await withHave(saved.results) };
}

const Picked = z.array(z.object({ name: z.string().trim().min(1).max(300), website: z.string().max(500), phone: z.string().max(300), address: z.string().max(500) })).min(1).max(150);

/** Adds the chosen search results to the main list. */
export async function addLeadsAction(input: unknown): Promise<Result> {
  const user = await requireUser();
  const parsed = Picked.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Select between 1 and 150 businesses." };
  const added = await addNew(user.id, parsed.data);
  return added ? { ok: true, message: `${added} added to ${STUDIO ? "Clients" : "Leads"}.` } : { ok: false, message: "Those are in your list already." };
}
