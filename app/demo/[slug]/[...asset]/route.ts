import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { renderDemoHtml } from "@/lib/demo-page";
import { requireUser } from "@/lib/auth";
import { STUDIO } from "@/lib/mode";

export const dynamic = "force-dynamic";

const MIME: Record<string, string> = {
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".svg": "image/svg+xml", ".webp": "image/webp", ".ico": "image/x-icon",
  ".css": "text/css; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".mjs": "application/javascript; charset=utf-8", ".json": "application/json; charset=utf-8",
  ".woff": "font/woff", ".woff2": "font/woff2", ".ttf": "font/ttf", ".otf": "font/otf", ".mp4": "video/mp4", ".webm": "video/webm",
};

/** Our own working files in a demo folder: never served. */
const PRIVATE = new Set(["prompt.md", "redesign.prompt.md", "previous.html"]);

/** Files of one demo folder (style.css, script.js, pictures, other pages), only from inside demos/<slug>. */
export async function GET(_: Request, { params }: { params: Promise<{ slug: string; asset: string[] }> }) {
  if (!STUDIO) return new Response("Not found", { status: 404 });
  await requireUser();
  const { slug, asset } = await params;
  if (!/^[a-z0-9-]{1,80}$/i.test(slug) || !asset?.length) return new Response("Not found", { status: 404 });
  const root = path.join(process.cwd(), "demos", slug);
  let name: string;
  try { name = asset.map((s) => decodeURIComponent(s)).join(path.sep); } catch { return new Response("Not found", { status: 404 }); }
  const file = path.resolve(root, name);
  const inside = path.relative(root, file);
  if (!inside || inside.startsWith("..") || path.isAbsolute(inside) || PRIVATE.has(path.basename(file).toLowerCase()) || !existsSync(file) || !statSync(file).isFile()) return new Response("Not found", { status: 404 });
  const ext = path.extname(file).toLowerCase();
  if (/\.html?$/.test(ext)) return new Response(renderDemoHtml(readFileSync(file, "utf8"), slug), { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-cache, no-store, must-revalidate" } });
  const type = MIME[ext];
  if (!type) return new Response("Not found", { status: 404 });
  // Styles and scripts change each time a demo is rebuilt; pictures and fonts can stay cached.
  return new Response(readFileSync(file), { headers: { "content-type": type, "cache-control": [".css", ".js", ".mjs", ".json"].includes(ext) ? "no-cache" : "public, max-age=86400, stale-while-revalidate=604800" } });
}
