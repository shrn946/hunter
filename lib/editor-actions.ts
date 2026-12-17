"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { uploadDemo } from "@/lib/live";
import { canGenerate, kickOnline } from "@/lib/online";
import { MODEL_ID } from "@/lib/models";
import { EmailList } from "@/lib/emails";
import { publicDemoUrl, setPublished } from "@/lib/outreach";
import type { Result } from "@/lib/studio-actions";
import { toUrl } from "@/lib/urls";

const Id = z.string().min(1).max(40);

async function studioUser() {
  const user = await requireUser();
  if (!(await canGenerate())) throw new Error("Only available on your computer.");
  return user;
}

const done = (message: string, ok = true): Result => {
  revalidatePath("/leads/create");
  return { ok, message };
};

const setSetting = (key: string, value: string) => db.setting.upsert({ where: { key }, create: { key, value }, update: { value } });

export type Template = { name: string; text: string };

async function templates(): Promise<Template[]> {
  const row = await db.setting.findUnique({ where: { key: "templates" } });
  return row ? (JSON.parse(row.value) as Template[]) : [];
}

export async function saveTemplateAction(name: string, text: string): Promise<Result> {
  await studioUser();
  const input = z.object({ name: z.string().trim().min(1).max(60), text: z.string().trim().min(1).max(4000) }).safeParse({ name, text });
  if (!input.success) return { ok: false, message: "A template needs a name and some text." };
  const list = [...(await templates()).filter((t) => t.name !== input.data.name), input.data].slice(-30);
  await setSetting("templates", JSON.stringify(list));
  return done(`Template "${input.data.name}" saved.`);
}

export async function deleteTemplateAction(name: string): Promise<Result> {
  await studioUser();
  await setSetting("templates", JSON.stringify((await templates()).filter((t) => t.name !== name)));
  return done("Template deleted.");
}

export async function setModelAction(model: string): Promise<Result> {
  await studioUser();
  await setSetting("model", z.string().regex(MODEL_ID).parse(model));
  return done(`New demos and proposals will use ${model}.`);
}

const Edit = z.object({
  businessName: z.string().trim().min(1).max(190),
  email: EmailList,
  websiteUrl: z.string().trim().max(500),
  details: z.string().trim().max(8000),
  prompt: z.string().trim().max(4000),
});

/** Saves the client's details and the prompt, and optionally queues the build. */
export async function editDemoAction(id: string, input: unknown, build: boolean): Promise<Result> {
  await requireUser();
  if (build && !(await canGenerate())) return { ok: false, message: "Demos are generated on your computer." };
  const parsed = Edit.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Check the business name and email address." };
  const { businessName, email, websiteUrl, details, prompt } = parsed.data;
  if (websiteUrl && !toUrl(websiteUrl)) return { ok: false, message: "That website address is not valid." };
  const demo = await db.demo.findUnique({ where: { id: Id.parse(id) }, select: { clientId: true, buildStatus: true, page: { select: { demoId: true } } } });
  if (!demo) return { ok: false, message: "That demo no longer exists." };
  if (demo.buildStatus === "BUILDING") return { ok: false, message: "Claude is building it. Stop it first, or wait." };
  if (build && demo.page && !prompt) return { ok: false, message: "Write what should change." };
  const url = toUrl(websiteUrl) || null;
  await db.$transaction([
    db.client.update({ where: { id: demo.clientId }, data: { businessName, email: email || null, websiteUrl: url } }),
    db.demo.update({ where: { id }, data: { originalUrl: url, siteDetails: details, buildPrompt: prompt, ...(build && { buildStatus: "QUEUED", buildError: null }) } }),
  ]);
  return done(build ? "Saved and queued." : "Saved.");
}

export async function applyPromptAction(ids: string[], prompt: string): Promise<Result> {
  await studioUser();
  const text = z.string().trim().min(1).max(4000).safeParse(prompt);
  if (!text.success) return { ok: false, message: "Write a prompt first." };
  // Built demos are left alone: their box holds change requests.
  const { count } = await db.demo.updateMany({ where: { id: { in: z.array(Id).min(1).max(500).parse(ids) }, page: { is: null }, buildStatus: { not: "BUILDING" } }, data: { buildPrompt: text.data } });
  return done(`Prompt set on ${count} unbuilt demos.`, count > 0);
}

export async function pageCodeAction(id: string): Promise<string> {
  await studioUser();
  return (await db.demoPage.findUnique({ where: { demoId: Id.parse(id) } }))?.html ?? "";
}

export async function savePageCodeAction(id: string, html: string): Promise<Result> {
  await studioUser();
  if (!/<html[\s>]/i.test(html) || !/<\/html>\s*$/i.test(html) || html.length > 1_000_000) return { ok: false, message: "Keep a complete page, from <html> to </html>." };
  await db.demoPage.update({ where: { demoId: Id.parse(id) }, data: { html } });
  return done("Page saved.");
}

export async function uploadAction(ids: string[]): Promise<Result> {
  const user = await requireUser();
  let count = 0;
  const problems: string[] = [];
  for (const id of z.array(Id).min(1).max(100).parse(ids)) {
    try {
      // On the live site there is nothing to copy: the public link is simply switched on.
      if (!publicDemoUrl("x")) await uploadDemo(db, user.id, id);
      else if (!(await setPublished(db, user.id, id, true))) throw new Error("Generate the demo first.");
      count++;
    } catch (e) {
      problems.push((e as Error).message.replace(/mysql:\/\/\S+/g, "").slice(0, 160));
    }
  }
  return done(`${count} uploaded to the live site.${problems.length ? ` ${problems.length} failed: ${problems[0]}` : ""}`, !problems.length);
}
