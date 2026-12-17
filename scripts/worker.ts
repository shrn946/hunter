// Runs on your computer: picks up demo requests and has the Claude CLI build them.
import { PrismaClient } from "@prisma/client";
import { analyzeNext, requeueStale } from "../lib/analysis-queue";
import { applyClaudeMode } from "../lib/claude-mode";
import { buildNext } from "../lib/builder";
import { advanceFlows } from "../lib/flow";
import { closeBrowser } from "../lib/site-analysis";
import { limited } from "../lib/db-url";
import { writeNext } from "../lib/proposal-writer";
import { runDue } from "../lib/scheduler";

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
  // Website analysis runs beside demo building (a browser, not Claude), one website at a time, in the order queued.
  const stop = { now: false };
  if (!once) {
    await requeueStale(db).catch(() => {});
    void analysisLoop(stop);
    // Scheduled emails that are due, beside everything else.
    setInterval(() => void runDue(db).catch((e) => console.error("scheduled email:", (e as Error).message.slice(0, 300))), 60_000).unref();
  }
  for (;;) {
    try {
      // API or CLI, and which model, as chosen in Settings.
      await applyClaudeMode(db);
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
  stop.now = true;
  clearInterval(heartbeat);
  await closeBrowser();
  await db.$disconnect();
}

async function analysisLoop(stop: { now: boolean }) {
  while (!stop.now) {
    try {
      const { model } = await applyClaudeMode(db);
      await advanceFlows(db);
      const done = await analyzeNext(db, model);
      if (done) console.log(new Date().toLocaleTimeString(), "analysed:", done);
      else if (done === null) {
        await closeBrowser(); // nothing left to read, so no empty browser stays open
        await new Promise((r) => setTimeout(r, 4000));
      }
    } catch (e) {
      // The table arrives with the database migration. Until then demos keep working and analysis waits.
      if ((e as { code?: string }).code === "P2021") {
        if (!missingTable) console.error("Website analysis is waiting for the database migration (prisma migrate deploy).");
        missingTable = true;
        await new Promise((r) => setTimeout(r, 60_000));
        continue;
      }
      console.error("analysis:", (e as Error).message.slice(0, 300));
      await new Promise((r) => setTimeout(r, 15_000));
    }
  }
}
let missingTable = false;

main();
