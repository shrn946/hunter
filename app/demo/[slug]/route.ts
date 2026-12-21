import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { db } from "@/lib/db";
import { renderDemoHtml } from "@/lib/demo-page";
import { demoResponse } from "@/lib/demo-response";
import { STUDIO } from "@/lib/mode";
import { requireUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

const waiting = `<!DOCTYPE html><html><head><meta charset="utf-8"><meta http-equiv="refresh" content="4"><title>Building the demo</title></head><body style="font-family:system-ui,sans-serif;padding:60px;text-align:center"><h2>This demo is being built</h2><p>The page reloads by itself when it is ready.</p></body></html>`;

/** A demo as it is on this computer: the files in demos/<slug> (what "Generate in terminal" writes), or the saved page. */
export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  if (!STUDIO) return new Response("Not found", { status: 404 });
  await requireUser();
  const { slug } = await params;
  if (!/^[a-z0-9-]{1,80}$/i.test(slug)) return new Response("Not found", { status: 404 });

  // While Claude is still writing the page, show a waiting page that reloads itself.
  const demo = await db.demo.findFirst({ where: { slug }, include: { page: { select: { html: true } } } });
  if (demo && (demo.buildStatus === "QUEUED" || demo.buildStatus === "BUILDING")) {
    return new Response(waiting, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
  }
  const file = path.join(process.cwd(), "demos", slug, "index.html");
  if (existsSync(file)) {
    return new Response(renderDemoHtml(readFileSync(file, "utf8"), slug), { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-cache, no-store, must-revalidate" } });
  }
  return demo?.page ? demoResponse(demo.page.html) : new Response("Demo not found", { status: 404 });
}
