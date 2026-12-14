import { db } from "@/lib/db";
import { demoResponse } from "@/lib/demo-response";

export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const demo = await db.demo.findFirst({ where: { slug, published: true }, include: { page: true } });
  return demo?.page ? demoResponse(demo.page.html) : new Response("Not found", { status: 404 });
}
