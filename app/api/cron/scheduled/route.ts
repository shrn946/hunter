// Opened by the hosting panel's cron job, so due emails go out even if the site was asleep.
import { db } from "@/lib/db";
import { CRON_KEY } from "@/lib/schedule";
import { runDue } from "@/lib/scheduler";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const given = new URL(request.url).searchParams.get("key");
  const token = (await db.setting.findUnique({ where: { key: CRON_KEY } }))?.value;
  if (!token || given !== token) return Response.json({ error: "Wrong key." }, { status: 401 });
  return Response.json({ handled: await runDue(db) });
}
