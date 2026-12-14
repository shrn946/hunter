// Runs on your computer: picks up demo requests and has the Claude CLI build them.
import { PrismaClient } from "@prisma/client";
import { buildNext } from "../lib/builder";
import { limited } from "../lib/db-url";
import { writeNext } from "../lib/proposal-writer";

const live = process.argv.includes("--live");
const url = live ? process.env.LIVE_DATABASE_URL : process.env.DATABASE_URL;
if (!url) throw new Error("No database address in .env.");
const db = new PrismaClient({ datasources: { db: { url: limited(url) } } });

async function main() {
  // Anything left half-built by a stopped worker goes back in the queue.
  await db.demo.updateMany({ where: { buildStatus: "BUILDING", updatedAt: { lt: new Date(Date.now() - 20 * 60_000) } }, data: { buildStatus: "QUEUED" } });
  await db.proposal.updateMany({ where: { status: "GENERATING", updatedAt: { lt: new Date(Date.now() - 20 * 60_000) } }, data: { status: "QUEUED" } });
  // Lets the page show whether the worker is running.
  const beat = () => {
    const value = new Date().toISOString();
    return db.setting.upsert({ where: { key: "worker" }, create: { key: "worker", value }, update: { value } }).catch(() => {});
  };
  await beat();
  const heartbeat = setInterval(beat, 15_000);
  console.log(`Waiting for demo requests (${url === process.env.LIVE_DATABASE_URL ? "live" : "development"} database). Press Ctrl+C to stop.`);
  const once = process.argv.includes("--once");
  const fallback = process.env.CLAUDE_MODEL;
  for (;;) {
    try {
      // The model chosen on the page, if any.
      process.env.CLAUDE_MODEL = (await db.setting.findUnique({ where: { key: "model" } }))?.value ?? fallback ?? "claude-opus-5-5";
      const title = (await writeNext(db)) ?? (await buildNext(db));
      if (title) console.log(new Date().toLocaleTimeString(), "finished:", title);
      if (once) break;
      if (!title) await new Promise((r) => setTimeout(r, 5000));
    } catch (e) {
      console.error((e as Error).message.slice(0, 300));
      if (once) break;
      await new Promise((r) => setTimeout(r, 30_000));
    }
  }
  clearInterval(heartbeat);
  await db.$disconnect();
}

main();
