"use server";

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { optionsKey, TYPES, type DemoOptions, type DemoType } from "@/lib/demo-options";
import { MODEL_ID } from "@/lib/models";
import { composePrompt, extractHtml } from "@/lib/builder";
import { NO_CHOICES, settingsCheck } from "@/lib/demo-design";
import { claudeBinary } from "@/lib/claude";
import { openClaudeTerminal, openFolder } from "@/lib/terminal";
import { installedSkills } from "@/lib/design-skills";
import { flowKey, type Flow } from "@/lib/flow";
import { leadKey, newSlug } from "@/lib/import";
import { scheduleKey } from "@/lib/schedule";
import { versionsKey } from "@/lib/services";
import { STUDIO } from "@/lib/mode";
import { appendLeads, parseBook, readSource, saveSource, type SourceRow } from "@/lib/source-file";
import { allRows, fromKey } from "@/lib/rows";
import { canGenerate, kickOnline } from "@/lib/online";
import { searchLeads, type Candidate } from "@/lib/lead-search";
import { countryFromUrl, enrich } from "@/lib/lead-enrich";
import { OTHER } from "@/lib/site-category";
import { analyzeSite } from "@/lib/analyze";
import { WA, whatsappNumber } from "@/lib/whatsapp";
import { joinPhones, readPhones, type PhoneInfo } from "@/lib/phones";
import { EMAIL_FIELD, emailProblem, joinEmails, splitEmails } from "@/lib/emails";
import { socialProfile, type Social } from "@/lib/contacts";
import { savedSearches, saveSearch } from "@/lib/search-history";
import { hasApiKey } from "@/lib/claude-api";
import { contactOutFor } from "@/lib/contactout";
import { getKey, loadKeys } from "@/lib/keys";
import { parseRows } from "@/lib/import-parse";
import { uploadDemo } from "@/lib/live";
import { STOPPED } from "@/lib/demo-options";
import { toUrl, urlKey } from "@/lib/urls";

export type Result = { ok: boolean; message: string };

const Keys = z.array(z.string().max(600)).min(1).max(100);
const local = { ok: false, message: "Local Machine Required: run this on your own computer." };

/** The rows are read again here; the page only sends their keys. */
const chosenRows = async (keys: string[]) => {
  const wanted = new Set(keys);
  return (await allRows()).rows.filter((r) => wanted.has(r.key) && r.url);
};

/** The lead behind each row, created the first time the row is used. */
async function ensureDemos(rows: SourceRow[]) {
  const clients = await db.client.findMany({ select: { id: true, businessName: true, websiteUrl: true, phone: true, demos: { orderBy: { createdAt: "asc" }, select: { id: true, slug: true, buildStatus: true } } } });
  const byKey = new Map(clients.map((c) => [leadKey(c.businessName, c.websiteUrl, c.phone), c]));
  const out: { id: string; slug: string | null; buildStatus: string }[] = [];
  for (const row of rows) {
    const client = byKey.get(row.key) ?? { ...(await db.client.create({ data: { businessName: row.businessName.trim(), websiteUrl: row.url || null, email: row.email.toLowerCase() || null, phone: row.phone || null, location: row.location || null, socialLinks: row.socialLinks.split(/\s+/).filter(Boolean) } })), demos: [] };
    if (!byKey.has(row.key) && row.from.length) await db.setting.upsert({ where: { key: fromKey(client.id) }, create: { key: fromKey(client.id), value: row.from.join() }, update: {} });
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
export async function analyzeRowsAction(keys: string[], email: "api" | "skip" = "api"): Promise<Result> {
  const user = await requireUser();
  const parsed = Keys.safeParse(keys);
  if (!parsed.success) return { ok: false, message: "Select between 1 and 100 businesses." };
  if (email !== "api" && email !== "skip") return { ok: false, message: "Choose an analysis option." };
  if (email === "api") {
    await loadKeys(db);
    if (!hasApiKey()) return { ok: false, message: "Add a Claude API key in Settings first." };
  }
  const rows = await chosenRows(parsed.data);
  if (!rows.length) return { ok: false, message: "None of those have a website to analyse." };
  for (const demo of await ensureDemos(rows)) await mark(demo.id, { email, demo: false, fresh: true, userId: user.id });
  await db.activityLog.create({ data: { userId: user.id, action: email === "api" ? "proposals requested" : "analysis requested", detail: { businesses: rows.length, email } } });
  revalidatePath("/workflow"); revalidatePath("/search");
  kickOnline();
  return { ok: true, message: `Started ${rows.length} website${rows.length > 1 ? "s" : ""}. The table updates as each step finishes.` };
}

/** Writes the email only, from the analysis already saved (the website is not opened again). Needs a Claude API key. */
export async function writeEmailRowsAction(keys: string[]): Promise<Result> {
  const user = await requireUser();
  const parsed = Keys.safeParse(keys);
  if (!parsed.success) return { ok: false, message: "Select between 1 and 100 businesses." };
  await loadKeys(db);
  if (!hasApiKey()) return { ok: false, message: "Add a Claude API key in Settings first." };
  const rows = await chosenRows(parsed.data);
  if (!rows.length) return { ok: false, message: "None of those have a website." };
  for (const demo of await ensureDemos(rows)) await mark(demo.id, { email: "api", demo: false, fresh: false, userId: user.id });
  await db.activityLog.create({ data: { userId: user.id, action: "proposals requested", detail: { businesses: rows.length, email: "only" } } });
  revalidatePath("/workflow"); revalidatePath("/search");
  kickOnline();
  return { ok: true, message: `Writing ${rows.length} email${rows.length > 1 ? "s" : ""} from the saved analysis.` };
}

const Build = z.object({ key: z.string().max(600), type: z.enum(Object.keys(TYPES) as [DemoType]), skill: z.string().max(60), model: z.union([z.literal(""), z.string().regex(MODEL_ID)]), prompt: z.string().trim().max(4000), fresh: z.boolean(),
  design: z.object({ layouts: z.array(z.string().max(60)).max(40), motion: z.array(z.string().max(60)).max(40), features: z.array(z.string().max(60)).max(80) }).default(NO_CHOICES),
  editedPrompt: z.string().max(80_000).optional(), terminal: z.boolean().default(false) });
export type DemoResult = Result & { slug?: string; terminal?: boolean; prompt?: string };

const FOOTER = "\n\n# Where to write the page\nDo not reply with the page. Write it into this folder as index.html, style.css and script.js (index.html links style.css and script.js). Edit only those three files, and use only the website\u0027s own images by address.\n";

/** The page the choices would build, loaded with what the prompt needs. */
async function jobFor(demoId: string, prompt: string) {
  const job = await db.demo.findUnique({ where: { id: demoId }, include: { client: true, page: true } });
  return job && { ...job, buildPrompt: prompt };
}

/** Keeps the demo choices for this business without building anything, so they are there next time. */
export async function saveDemoSettingsAction(input: unknown): Promise<Result> {
  await requireUser();
  const parsed = Build.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Check the choices and keep the instructions under 4000 characters." };
  const { key, type, skill, model, fresh, design, editedPrompt } = parsed.data;
  if (skill && !installedSkills().includes(skill)) return { ok: false, message: "That design skill is not installed." };
  const rows = await chosenRows([key]);
  if (!rows.length) return { ok: false, message: "That business is no longer in the list, or has no website." };
  const [demo] = await ensureDemos(rows);
  const value = JSON.stringify({ type, skill, model, fresh, design, ...(editedPrompt?.trim() ? { editedPrompt } : {}) } satisfies DemoOptions);
  await db.setting.upsert({ where: { key: optionsKey(demo.id) }, create: { key: optionsKey(demo.id), value }, update: { value } });
  revalidatePath("/workflow"); revalidatePath("/search");
  return { ok: true, message: "Demo settings saved. They will be here next time you open this." };
}

/** Builds (or changes) one demo with the choices from the prompt screen, then rewrites its proposal.
 *  With terminal on, nothing is queued: Claude opens in its own window and writes the files in demos/<slug>. */
export async function buildDemoAction(input: unknown): Promise<DemoResult> {
  const user = await requireUser();
  if (!(await canGenerate())) return { ok: false, message: "Local Machine Required: demos are built on your own computer." };
  const parsed = Build.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Check the choices and keep the instructions under 4000 characters." };
  const { key, type, skill, model, prompt, fresh, design, editedPrompt, terminal } = parsed.data;
  if (skill && !installedSkills().includes(skill)) return { ok: false, message: "That design skill is not installed." };
  const rows = await chosenRows([key]);
  if (!rows.length) return { ok: false, message: "That business is no longer in the list, or has no website." };
  const [demo] = await ensureDemos(rows);
  if (demo.buildStatus === "QUEUED" || demo.buildStatus === "BUILDING") return { ok: false, message: "This demo is already being built." };

  const options: DemoOptions = { type, skill, model, fresh, design, ...(editedPrompt?.trim() ? { editedPrompt } : {}) };
  const value = JSON.stringify(options);
  await db.setting.upsert({ where: { key: optionsKey(demo.id) }, create: { key: optionsKey(demo.id), value }, update: { value } });
  await db.demo.update({ where: { id: demo.id }, data: { buildPrompt: prompt } });

  if (terminal) {
    try {
      const job = await jobFor(demo.id, prompt);
      const slug = demo.slug ?? "";
      if (!job || !slug) return { ok: false, message: "That demo has no folder name yet. Try again." };
      const dir = path.join(process.cwd(), "demos", slug);
      mkdirSync(dir, { recursive: true });
      // An edited prompt is saved and run exactly as you wrote it.
      writeFileSync(path.join(dir, "redesign.prompt.md"), editedPrompt?.trim() ? editedPrompt : (await composePrompt(job, options)) + FOOTER);
      openClaudeTerminal({ dir, slug, claude: claudeBinary(), model: model || undefined });
      openFolder(dir);
      await db.activityLog.create({ data: { userId: user.id, action: "demo started in terminal", detail: { name: rows[0].businessName } } });
      revalidatePath("/workflow"); revalidatePath("/search");
      return { ok: true, terminal: true, slug, message: `Claude is running in a terminal window for demos/${slug}. Approve its steps there. When it says it has finished, open /demo/${slug}, then press "Use the terminal result".` };
    } catch (e) {
      return { ok: false, message: (e as Error).message.slice(0, 300) };
    }
  }

  await mark(demo.id, { demo: true, build: true, userId: user.id });
  await db.activityLog.create({ data: { userId: user.id, action: "demo requested", detail: { name: rows[0].businessName } } });
  revalidatePath("/workflow"); revalidatePath("/search");
  kickOnline();
  return { ok: true, slug: demo.slug ?? undefined, message: "Demo started. You can leave this screen; it keeps going." };
}

/** The full prompt these choices would send, so you can read and edit it first. Nothing is run. */
export async function previewPromptAction(input: unknown): Promise<DemoResult> {
  await requireUser();
  if (!(await canGenerate())) return { ok: false, message: "Local Machine Required: demos are built on your own computer." };
  const parsed = Build.safeParse({ ...(input as object), editedPrompt: undefined });
  if (!parsed.success) return { ok: false, message: "Check the choices and keep the instructions under 4000 characters." };
  const { key, type, skill, model, prompt, fresh, design, terminal } = parsed.data;
  if (skill && !installedSkills().includes(skill)) return { ok: false, message: "That design skill is not installed." };
  const rows = await chosenRows([key]);
  if (!rows.length) return { ok: false, message: "That business is no longer in the list, or has no website." };
  const [demo] = await ensureDemos(rows);
  const job = await jobFor(demo.id, prompt);
  if (!job) return { ok: false, message: "That demo was not found." };
  try {
    const text = (await composePrompt(job, { type, skill, model, fresh, design })) + (terminal ? FOOTER : "");
    return { ok: true, message: "Prompt ready.", prompt: text };
  } catch (e) {
    return { ok: false, message: (e as Error).message.slice(0, 300) };
  }
}

const inline = (js: string) => js.replace(/<\/script/gi, "<\\/script");

/** Puts the files Claude wrote in demos/<slug> into the demo: one HTML page, as every other demo is. */
export async function importTerminalDemoAction(key: string): Promise<DemoResult> {
  const user = await requireUser();
  if (!(await canGenerate())) return { ok: false, message: "Local Machine Required: demos are built on your own computer." };
  const rows = await chosenRows([String(key).slice(0, 600)]);
  if (!rows.length) return { ok: false, message: "That business is no longer in the list." };
  const [demo] = await ensureDemos(rows);
  const dir = path.join(process.cwd(), "demos", demo.slug ?? "-");
  const read = (name: string) => { try { return readFileSync(path.join(dir, name), "utf8"); } catch { return ""; } };
  const index = read("index.html");
  if (!index.trim()) return { ok: false, message: `There is no index.html in demos/${demo.slug} yet. Wait for the terminal session to finish.` };
  const css = read("style.css");
  const js = read("script.js");
  let html = index;
  if (css) html = /<link\b[^>]*href=["\x27]\.?\/?style\.css[^>]*>/i.test(html) ? html.replace(/<link\b[^>]*href=["\x27]\.?\/?style\.css[^>]*>/i, () => `<style>\n${css}\n</style>`) : html.replace(/<\/head>/i, () => `<style>\n${css}\n</style>\n</head>`);
  if (js) html = /<script\b[^>]*src=["\x27]\.?\/?script\.js[^>]*>\s*<\/script>/i.test(html) ? html.replace(/<script\b[^>]*src=["\x27]\.?\/?script\.js[^>]*>\s*<\/script>/i, () => `<script>\n${inline(js)}\n</script>`) : html.replace(/<\/body>/i, () => `<script>\n${inline(js)}\n</script>\n</body>`);
  try { html = extractHtml(html); } catch { return { ok: false, message: "index.html is not a complete page yet." }; }
  const chosen = await db.setting.findUnique({ where: { key: optionsKey(demo.id) } });
  const options = chosen ? (JSON.parse(chosen.value) as DemoOptions) : null;
  const notes = settingsCheck(html, options?.design ?? NO_CHOICES, options?.editedPrompt);
  if (options?.editedPrompt?.trim()) notes.unshift("Settings check: your edited prompt was used, so libraries it does not ask for are skipped.");
  const full = await db.demo.findUnique({ where: { id: demo.id }, select: { clientId: true, title: true } });
  await db.$transaction([
    db.demoPage.upsert({ where: { demoId: demo.id }, create: { demoId: demo.id, html }, update: { html } }),
    db.demo.update({ where: { id: demo.id }, data: { buildStatus: "DONE" } }),
    db.client.updateMany({ where: { id: full?.clientId, status: "NEW" }, data: { status: "DEMO_CREATED" } }),
    db.activityLog.create({ data: { userId: user.id, clientId: full?.clientId, action: "demo built in terminal", detail: { name: full?.title ?? "", ...(notes.length ? { notes } : {}) } } }),
  ]);
  revalidatePath("/workflow"); revalidatePath("/search");
  return { ok: true, slug: demo.slug ?? undefined, message: "The terminal result is now the demo." + (notes.length ? " Note: " + notes.join(" ") : "") + " Pictures kept only in the folder are not included; use the website\u0027s own image addresses." };
}

/** Stops whatever is waiting or running for these businesses: analysis, demo and proposal. */
export async function stopRowsAction(keys: string[]): Promise<Result> {
  await requireUser();
  const parsed = Keys.safeParse(keys);
  if (!parsed.success) return { ok: false, message: "Nothing to stop." };
  const rows = await chosenRows(parsed.data);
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
  revalidatePath("/workflow"); revalidatePath("/search");
  return { ok: true, message: "Stopped." };
}

/** On your computer the spreadsheet is saved in raw/; the live site has no files, so its businesses are added at once. */
export async function uploadFileAction(form: FormData): Promise<Result> {
  const user = await requireUser();
  const file = form.get("file");
  if (!(file instanceof File) || !file.size) return { ok: false, message: "Choose a file first." };
  if (file.size > 9 * 1024 * 1024) return { ok: false, message: "That file is larger than 9 MB." };
  try {
    if (!STUDIO) {
      if (!/\.(xlsx|xls|csv)$/i.test(file.name)) return { ok: false, message: "Upload an Excel (.xlsx, .xls) or CSV file." };
      const have = new Set((await allRows()).rows.map((r) => r.key));
      const fresh = new Map<string, SourceRow>();
      for (const row of parseBook(file.name, Buffer.from(await file.arrayBuffer()))) {
        const url = toUrl(row.websiteUrl) || "";
        const key = leadKey(row.businessName, url, row.phone);
        if (row.businessName.trim() && !have.has(key)) fresh.set(key, { ...row, url, key, from: ["excel"] });
      }
      if (fresh.size > 500) return { ok: false, message: `That file has ${fresh.size} new businesses. Upload up to 500 at a time.` };
      await ensureDemos([...fresh.values()]);
      if (fresh.size) await db.activityLog.create({ data: { userId: user.id, action: "leads imported", detail: { businesses: fresh.size } } });
      revalidatePath("/workflow"); revalidatePath("/search");
      return { ok: true, message: fresh.size ? `${fresh.size} new added to Clients.` : "No new businesses in that file." };
    }
    const name = saveSource(file.name, Buffer.from(await file.arrayBuffer()));
    revalidatePath("/workflow"); revalidatePath("/search");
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
  revalidatePath("/workflow"); revalidatePath("/search");
  const skipped = source.rows.length - fresh.length + source.duplicates;
  return { ok: !source.errors.length, message: `Read ${source.files.length} file${source.files.length > 1 ? "s" : ""}: ${fresh.length} new lead${fresh.length === 1 ? "" : "s"} added, ${skipped} duplicate${skipped === 1 ? "" : "s"} skipped.${source.errors.length ? ` ${source.errors.join(" ")}` : ""}` };
}

/** Puts a demo's public link online, so it can go in the proposal. */
export async function publishDemoAction(key: string): Promise<Result> {
  const user = await requireUser();
  if (!STUDIO) return local;
  const rows = await chosenRows([z.string().max(600).parse(key)]);
  if (!rows.length) return { ok: false, message: "That business is no longer in the files." };
  const [demo] = await ensureDemos(rows);
  try {
    const link = await uploadDemo(db, user.id, demo.id);
    revalidatePath("/workflow"); revalidatePath("/search");
    return { ok: true, message: `Published: ${link}` };
  } catch (e) {
    return { ok: false, message: `Not published: ${(e as Error).message.replace(/mysql:\/\/\S+/g, "").slice(0, 200)}` };
  }
}

const Query = z.object({ what: z.string().trim().min(2).max(100), where: z.string().trim().max(300), amount: z.union([z.literal(5), z.literal(20), z.literal(40), z.literal(60)]), maps: z.boolean(), web: z.boolean(), add: z.boolean(), category: z.string().trim().max(100).optional(), country: z.string().trim().max(100).optional(), state: z.string().trim().max(100).optional(), city: z.string().trim().max(100).optional(), basic: z.boolean().default(true), contactout: z.boolean().default(false) });

export type PhoneRow = PhoneInfo & { whatsapp: "yes" | "no" | "site" | "" };
export type Found = Candidate & { have: boolean; phones: PhoneRow[] };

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
async function addNew(userId: string, leads: (Partial<Candidate> & { name: string; website: string; phone: string; address: string })[]) {
  const have = await knownLeads();
  const fresh = leads.map((l) => ({ ...l, name: l.name.trim().slice(0, 190), website: toUrl(l.website) || "", phone: l.phone.slice(0, 190), address: l.address.slice(0, 190) })).filter((l) => l.name && !have(l.name, l.website, l.phone));
  if (!fresh.length) return 0;
  // On this computer they also go into a spreadsheet in raw/, so Clients lists them. The live site has no files.
  if (STUDIO) appendLeads(fresh);
  const rows = parseRows([["Name", "Phone", "Domain", "Address"], ...fresh.map((l) => [l.name, l.phone, l.website, l.address])]).map((row): SourceRow => {
    const url = toUrl(row.websiteUrl);
    return { ...row, url, key: leadKey(row.businessName, url, row.phone), from: ["search"] };
  });
  await ensureDemos(rows);
  await saveBasic(fresh);
  await db.activityLog.create({ data: { userId, action: "leads added from search", detail: { businesses: fresh.length } } });
  revalidatePath("/workflow"); revalidatePath("/search");
  revalidatePath("/leads");
  return fresh.length;
}

/** What the basic analysis already found goes onto the new client and into a finished analysis record, so Clients shows it without reading the site again. */
async function saveBasic(leads: Partial<Candidate>[] & { website: string; name: string; phone: string; address: string }[]) {
  for (const l of leads) {
    if (!l.website || l.platform === undefined || l.platform === "") continue;
    const url = toUrl(l.website);
    const client = url && (await db.client.findFirst({ where: { websiteUrl: url } }));
    if (!client || (await db.siteAnalysis.findFirst({ where: { clientId: client.id, status: "DONE" }, select: { id: true } }))) continue;
    const socials = (l.socials ?? []).map(socialProfile).filter((x): x is Social => !!x).map((x) => ({ ...x, page: "search" }));
    const location = [l.city, l.state, l.country].filter(Boolean).join(", ");
    await db.client.update({ where: { id: client.id }, data: { email: client.email ?? (joinEmails([l.email ?? ""]) || null), phone: client.phone ?? (l.phone || null), location: client.location ?? (location || l.address || null), socialLinks: Array.isArray(client.socialLinks) && client.socialLinks.length ? undefined : (l.socials ?? []) } });
    await db.siteAnalysis.create({ data: {
      websiteUrl: url, host: new URL(url).hostname.slice(0, 190), source: "SINGLE", status: "DONE", withAi: false, clientId: client.id, businessName: l.name.slice(0, 190), finishedAt: new Date(),
      summary: `Basic analysis from the Search page${l.category ? `: ${l.category}` : ""}.`,
      emails: splitEmails(l.email).map((value) => ({ value, page: "search" })), phones: readPhones(l.phone, `${l.address} ${l.country ?? ""} ${l.website}`).map((p) => ({ value: p.text, page: "search" })), socialLinks: socials,
      techStack: l.platform && !/^(Could not open|Timed out|Custom)/.test(l.platform) ? [{ name: l.platform, category: "Platform" }] : [],
      design: { location, category: l.category ?? "", services: [], hours: "", whatsapp: l.whatsapp ?? "", state: l.state ?? "", city: l.city ?? "", country: l.country ?? "", pagesRead: ["search basic analysis"], issues: [], notes: [], score: null },
      performance: { issues: [], warnings: [] }, seo: { issues: [] }, opportunities: [], appliedToLead: "Added from the Search page",
    } });
  }
}

/** Adds extra email addresses to a business already in Clients. A business not added yet keeps them on its search row until it is. */
export async function addEmailsAction(website: string, emails: string): Promise<Result> {
  await requireUser();
  const problem = emailProblem(emails);
  if (problem || !splitEmails(emails).length) return { ok: false, message: problem || "Enter an email address." };
  const url = toUrl(website);
  const client = url ? await db.client.findFirst({ where: { websiteUrl: url } }) : null;
  if (!client) return { ok: true, message: "Email kept on this row. It is saved with the business when you add it to your list." };
  const next = joinEmails([client.email ?? "", emails]);
  if (next.length > EMAIL_FIELD) return { ok: false, message: "Too many addresses for one lead: remove one first." };
  await db.client.update({ where: { id: client.id }, data: { email: next } });
  revalidatePath("/workflow"); revalidatePath("/search");
  return { ok: true, message: `Added to ${client.businessName}.` };
}

/** Each phone number of a result, tidied, with its line type and what is known about WhatsApp (your mark first, then a WhatsApp number on their website). */
const phoneRows = (r: Candidate, marks: Map<string, string>): PhoneRow[] => {
  const site = (r.whatsapp ?? "").replace(/\D/g, "");
  return readPhones(r.phone, `${r.address} ${r.country ?? ""} ${r.website}`).map((p) => {
    const m = p.number ? marks.get(p.number) : undefined;
    const onSite = !!site && !!p.number && p.number.slice(-9) === site.slice(-9);
    return { ...p, whatsapp: m === "yes" || m === "no" ? m : onSite ? "site" : "" };
  });
};

const withHave = async (results: Candidate[]): Promise<Found[]> => {
  const have = await knownLeads();
  const marks = new Map((await db.setting.findMany({ where: { key: { startsWith: WA } } })).map((m) => [m.key.slice(WA.length), m.value]));
  return results.map((r) => ({ ...r, have: have(r.name, r.website, r.phone), phones: phoneRows(r, marks) }));
};

/** Adds phone numbers to a business already in Clients. A business not added yet keeps them on its search row. */
export async function addPhonesAction(website: string, phones: string): Promise<Result> {
  await requireUser();
  const list = phones.split(/[,;|\n]/).map((p) => p.trim()).filter(Boolean);
  const bad = list.find((p) => !phoneOk(p));
  if (bad || !list.length) return { ok: false, message: bad ? `"${bad.slice(0, 40)}" is not a phone number.` : "Enter a phone number." };
  const url = toUrl(website);
  const client = url ? await db.client.findFirst({ where: { websiteUrl: url } }) : null;
  if (!client) return { ok: true, message: "Number kept on this row. It is saved with the business when you add it to your list." };
  const next = joinPhones(readPhones([client.phone ?? "", ...list].join(", "), `${client.location ?? ""} ${url}`));
  if (next.length > 190) return { ok: false, message: "Too many numbers for one business." };
  await db.client.update({ where: { id: client.id }, data: { phone: next } });
  revalidatePath("/workflow"); revalidatePath("/search");
  return { ok: true, message: `Added to ${client.businessName}.` };
}

const Row = z.object({ name: z.string().max(300), website: z.string().max(500), phone: z.string().max(400), address: z.string().max(500), email: z.string().max(400).optional(), socials: z.array(z.string().max(500)).max(20).optional(), whatsapp: z.string().max(30).optional(), country: z.string().max(100).optional(), category: z.string().max(100).optional(), platform: z.string().max(60).optional(), state: z.string().max(100).optional(), city: z.string().max(100).optional(), source: z.enum(["Google Maps", "Web"]).optional() });

/** "Analyze again" on a search result: reads the website deeply again (our download, then TinyFish on the pages and the contact pages) and keeps everything already on the row, including what you typed. */
export async function reanalyzeFoundAction(input: unknown): Promise<Result & { row?: Found }> {
  await requireUser();
  const parsed = Row.safeParse(input);
  if (!parsed.success) return { ok: false, message: "That business cannot be analyzed." };
  const r = parsed.data;
  const url = toUrl(r.website);
  if (!url) return { ok: false, message: "This business has no website to analyze." };
  await loadKeys(db);
  const c = (await enrich([url])).get(url);
  if (!c || c.platform === "Could not open" && !c.email && !c.phone) return { ok: false, message: "The website could not be read this time. What is on the row is unchanged." };
  const hints = `${r.address} ${r.country ?? ""} ${url}`;
  const before = { emails: splitEmails(r.email).length, phones: readPhones(r.phone, hints).length };
  const email = joinEmails([r.email ?? "", c.email]);
  const phone = joinPhones(readPhones(`${r.phone}, ${c.phone}`, hints).slice(0, 8));
  const socials = [...new Set([...(r.socials ?? []), ...c.socials])];
  const next: Candidate = { ...r, source: r.source ?? "Web", email, phone, socials, whatsapp: c.whatsapp || r.whatsapp || "", platform: c.platform, category: c.category && c.category !== OTHER ? c.category : r.category };
  const client = await db.client.findFirst({ where: { websiteUrl: url } });
  if (client) await db.client.update({ where: { id: client.id }, data: { email: joinEmails([client.email ?? "", email]) || null, phone: joinPhones(readPhones(`${client.phone ?? ""}, ${phone}`, hints)).slice(0, 190) || null, socialLinks: socials } });
  const [row] = await withHave([next]);
  const gained = [splitEmails(email).length - before.emails && `${splitEmails(email).length - before.emails} new email${splitEmails(email).length - before.emails > 1 ? "s" : ""}`, row.phones.length - before.phones && `${row.phones.length - before.phones} new phone${row.phones.length - before.phones > 1 ? "s" : ""}`].filter(Boolean);
  return { ok: true, message: `Analyzed again: ${gained.length ? gained.join(", ") : "nothing new found"}.${client ? " Saved to Clients." : ""}`, row };
}

/** Looks for new businesses and saves the search. With `add`, the new ones go straight into the list. */
export async function findLeadsAction(input: unknown): Promise<Result & { results: Found[] }> {
  const user = await requireUser();
  const parsed = Query.safeParse(input);
  if (!parsed.success || !(parsed.data.maps || parsed.data.web)) return { ok: false, message: "Say what to look for, and pick at least one source.", results: [] };
  const { what, where, amount, add, category, country, state, city, basic, contactout, ...use } = parsed.data;
  await loadKeys(db);
  const { results, notes } = await searchLeads(what, where, amount, use);
  // Basic analysis: read each website (no AI, no credits) for contacts, WhatsApp, platform and category.
  const contacts = basic ? await enrich(results.map((r) => r.website)) : new Map();
  for (const r of results) {
    const c = contacts.get(r.website);
    r.email = c?.email ?? "";
    r.socials = c?.socials ?? [];
    r.whatsapp = c?.whatsapp ?? "";
    r.platform = basic ? (c?.platform ?? (r.website ? "" : "No website")) : "";
    r.phone = joinPhones(readPhones([r.phone, c?.phone ?? ""].join(", "), `${r.address} ${country ?? ""} ${r.website}`).slice(0, 8));
    r.category = (basic && r.website ? c?.category : "") || (basic ? OTHER : category || what);
    r.country = country || countryFromUrl(r.website);
    r.state = state ?? "";
    r.city = city ?? "";
  }
  // ContactOut, only when asked: businesses whose site gave no email, at most 10 a search, to keep the credits used small.
  if (contactout) {
    if (!getKey("CONTACTOUT_API_KEY")) notes.push("ContactOut: add its key on the Settings page.");
    else {
      const todo = results.filter((r) => r.website && !r.email).slice(0, 10);
      let found = 0;
      for (const r of todo) {
        try {
          const got = await contactOutFor(r.website, r.name);
          if (got?.email) { r.email = got.email; found++; }
          if (!r.phone && got?.phone) r.phone = got.phone;
        } catch (e) {
          notes.push((e as Error).message.slice(0, 160));
          break;
        }
      }
      notes.push(`ContactOut: ${found} email${found === 1 ? "" : "s"} found for ${todo.length} business${todo.length === 1 ? "" : "es"} without one.`);
    }
  }
  if (results.length) await saveSearch(db, what, where, results);
  const added = add ? await addNew(user.id, results) : 0;
  revalidatePath("/workflow"); revalidatePath("/search");
  const message = [`${results.length} businesses found.`, add && `${added} new added to Clients.`, ...notes].filter(Boolean).join(" ");
  return { ok: !notes.length, message, results: await withHave(results) };
}

/** Every business from every saved search, each once, newest search first. Nothing is searched, so no credit is used. */
export async function allSavedAction(): Promise<Result & { results: Found[] }> {
  await requireUser();
  const seen = new Set<string>();
  const all: Candidate[] = [];
  for (const s of await savedSearches(db)) {
    for (const r of s.results) {
      const id = urlKey(r.website).split("/")[0] || `name:${r.name.toLowerCase()}|${r.phone.replace(/\D/g, "")}`;
      if (seen.has(id)) continue;
      seen.add(id);
      all.push(r);
    }
  }
  return { ok: true, message: `${all.length} businesses from your saved searches.`, results: await withHave(all.slice(0, 3000)) };
}

/** Shows a saved search again. Nothing is searched, so no credit is used. */
export async function openSearchAction(id: string): Promise<Result & { results: Found[] }> {
  await requireUser();
  const saved = (await savedSearches(db)).find((s) => s.id === id);
  if (!saved) return { ok: false, message: "That search is no longer saved.", results: [] };
  return { ok: true, message: `Saved search: ${saved.what} in ${saved.where}. No search credit used.`, results: await withHave(saved.results) };
}

const Picked = z.array(z.object({ name: z.string().trim().min(1).max(300), website: z.string().max(500), phone: z.string().max(300), address: z.string().max(500),
  email: z.string().max(400).optional(), socials: z.array(z.string().max(500)).max(20).optional(), platform: z.string().max(60).optional(), category: z.string().max(100).optional(), country: z.string().max(100).optional(), state: z.string().max(100).optional(), city: z.string().max(100).optional(), whatsapp: z.string().max(30).optional() })).min(1).max(150);

/** Adds the chosen search results to the main list. */
export async function addLeadsAction(input: unknown): Promise<Result> {
  const user = await requireUser();
  const parsed = Picked.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Select between 1 and 150 businesses." };
  const added = await addNew(user.id, parsed.data);
  return added ? { ok: true, message: `${added} added to Clients.` } : { ok: false, message: "Those are in your list already." };
}

/** The lead behind a Clients row, created on first use. */
async function clientOfRow(key: string) {
  const row = (await allRows()).rows.find((r) => r.key === key);
  if (!row) return null;
  await ensureDemos([row]);
  const clients = await db.client.findMany();
  return clients.find((c) => leadKey(c.businessName, c.websiteUrl, c.phone) === key) ?? clients.find((c) => !!c.websiteUrl && !!row.url && urlKey(c.websiteUrl) === urlKey(row.url)) ?? null;
}

const phoneList = (value: string) => value.split(/[,;|\n]| or /i).map((p) => p.trim()).filter(Boolean);
const phoneOk = (p: string) => /^[+\d][\d\s().\-]{5,}$/.test(p) && p.replace(/\D/g, "").length >= 7 && p.replace(/\D/g, "").length <= 15;

/** Takes one email address or phone number off a client. */
export async function removeClientContactAction(key: string, kind: "email" | "phone", value: string): Promise<Result> {
  await requireUser();
  const client = await clientOfRow(key);
  if (!client) return { ok: false, message: "This business is not in your list yet." };
  const digits = (p: string) => p.replace(/\D/g, "").slice(-9);
  if (kind === "email") await db.client.update({ where: { id: client.id }, data: { email: splitEmails(client.email ?? "").filter((e) => e.toLowerCase() !== value.toLowerCase()).join(", ") || null } });
  else await db.client.update({ where: { id: client.id }, data: { phone: phoneList(client.phone ?? "").filter((p) => digits(p) !== digits(value)).join(", ") || null } });
  revalidatePath("/workflow"); revalidatePath("/search");
  return { ok: true, message: "Removed." };
}

/** Replaces a business's phone numbers with the ones typed: several can be given, separated by commas. */
export async function savePhonesAction(key: string, phones: string): Promise<Result> {
  await requireUser();
  const list = [...new Set(phoneList(phones))];
  const bad = list.find((p) => !phoneOk(p));
  if (bad) return { ok: false, message: `"${bad.slice(0, 40)}" is not a phone number. Use digits, and start with + and the country code to check WhatsApp.` };
  const value = list.join(", ");
  if (value.length > 190) return { ok: false, message: "Too many numbers for one business." };
  const client = await clientOfRow(key);
  if (!client) return { ok: false, message: "That business is no longer in the list." };
  await db.client.update({ where: { id: client.id }, data: { phone: value || null } });
  revalidatePath("/workflow"); revalidatePath("/search");
  return { ok: true, message: list.length ? `Saved ${list.length} number${list.length > 1 ? "s" : ""}.` : "Phone numbers removed." };
}

/** Reads the website again for a WhatsApp number and marks the numbers it matches. WhatsApp has no public lookup, so the rest stay "not checked" for you to open and mark. */
export async function checkWhatsAppAction(key: string): Promise<Result> {
  await requireUser();
  const client = await clientOfRow(key);
  if (!client?.websiteUrl) return { ok: false, message: "This business has no website to read." };
  let links: string[] = [];
  try {
    links = (await analyzeSite(client.websiteUrl)).socialLinks;
  } catch (e) {
    return { ok: false, message: `The website could not be read: ${(e as Error).message.slice(0, 120)}` };
  }
  const found = [...new Set(links.map((l) => l.match(/wa\.me\/\+?(\d{8,15})|[?&]phone=\+?(\d{8,15})/i)).filter((m): m is RegExpMatchArray => !!m).map((m) => m[1] || m[2]))];
  const hints = `${client.location ?? ""} ${client.websiteUrl}`;
  const mine = phoneList(client.phone ?? "").map((p) => whatsappNumber(p, hints)).filter(Boolean);
  const matched: string[] = [], added: string[] = [];
  for (const n of found) {
    const same = mine.find((m) => m === n || m.slice(-9) === n.slice(-9));
    const k = WA + (same ?? n);
    await db.setting.upsert({ where: { key: k }, create: { key: k, value: "yes" }, update: { value: "yes" } });
    if (same) matched.push(`+${same}`);
    else added.push(`+${n}`);
  }
  if (added.length) await db.client.update({ where: { id: client.id }, data: { phone: [...phoneList(client.phone ?? ""), ...added].join(", ").slice(0, 190) } });
  revalidatePath("/workflow"); revalidatePath("/search");
  if (!found.length) return { ok: true, message: "No WhatsApp number was found on the website. WhatsApp has no public check, so open each number with the WhatsApp icon and mark what you see." };
  return { ok: true, message: [matched.length && `${matched.join(", ")} found as WhatsApp on the website.`, added.length && `${added.join(", ")} added: the website lists it for WhatsApp.`].filter(Boolean).join(" ") };
}

export type RecordTools = {
  key: string; demoId: string; name: string; email: string; website: string; built: boolean; link: string | null; analysisId: string;
  analysis: "Completed" | "Running" | "Pending"; findings: string[]; summary: string; subject: string; body: string; versions: Record<string, { subject: string; body: string }>;
  schedule?: import("@/lib/schedule").Schedule; unsubscribed: string[];
};

/** What the Analyze, Results and Email icons of a saved-search record need. The business must already be in your client list. */
export async function recordToolsAction(website: string): Promise<Result & { tools?: RecordTools }> {
  await requireUser();
  const url = toUrl(website);
  const client = url ? await db.client.findFirst({ where: { websiteUrl: url } }) : null;
  if (!client) return { ok: false, message: "Add this business to the client list first." };
  const key = leadKey(client.businessName, client.websiteUrl, client.phone);
  const rows = await chosenRows([key]);
  if (!rows.length) return { ok: false, message: "This business has no website to read." };
  const [made] = await ensureDemos(rows);
  const demo = await db.demo.findUnique({ where: { id: made.id }, include: { page: { select: { updatedAt: true } }, proposals: { orderBy: { createdAt: "desc" }, take: 1 } } });
  if (!demo) return { ok: false, message: "No lead record yet." };
  const analysis = await db.siteAnalysis.findFirst({ where: { clientId: client.id }, orderBy: { createdAt: "desc" } });
  const proposal = demo.proposals[0];
  const settings = await db.setting.findMany({ where: { key: { in: [`uploaded:${demo.id}`, scheduleKey(demo.id), ...(proposal ? [versionsKey(proposal.id)] : [])] } } });
  const val = (k: string) => settings.find((x) => x.key === k)?.value;
  const { shareLink } = await import("@/lib/outreach");
  const { unsubscribed } = await import("@/lib/unsubscribe");
  const gone = await unsubscribed();
  const findings = ((Array.isArray(analysis?.opportunities) ? analysis.opportunities : []) as { text: string }[]).map((i) => i.text).slice(0, 20);
  return {
    ok: true, message: "",
    tools: {
      key, demoId: demo.id, name: client.businessName, email: client.email ?? "", website: client.websiteUrl ?? "", built: !!demo.page, link: shareLink(demo, val(`uploaded:${demo.id}`)),
      analysisId: analysis?.id ?? "", analysis: analysis?.status === "DONE" ? "Completed" : analysis && analysis.status !== "FAILED" ? "Running" : "Pending", findings, summary: analysis?.summary ?? "",
      subject: proposal?.status === "DRAFT" || proposal?.status === "APPROVED" ? proposal.subject ?? "" : proposal?.subject ?? "", body: proposal?.body ?? "",
      versions: JSON.parse(val(versionsKey(proposal?.id ?? "")) || "{}"), schedule: val(scheduleKey(demo.id)) ? JSON.parse(val(scheduleKey(demo.id))!) : undefined,
      unsubscribed: gone.map((g) => g.email).filter((e) => splitEmails(client.email ?? "").includes(e)),
    },
  };
}
