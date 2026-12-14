import { getUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { demoResponse } from "@/lib/demo-response";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await getUser())) return new Response("Not signed in.", { status: 401 });
  const page = await db.demoPage.findUnique({ where: { demoId: (await params).id } });
  return page ? demoResponse(page.html) : new Response("Not built yet.", { status: 404 });
}
