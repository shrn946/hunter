// The live site has no worker process, so it does the queued work itself: analysis always, and writing
// emails and building demos while the Claude API is switched on.
import "server-only";

import { after } from "next/server";
import { analyzeNext, requeueStale } from "./analysis-queue";
import { buildNext } from "./builder";
import { hasApiKey } from "./claude-api";
import { claudeMode, applyClaudeMode } from "./claude-mode";
import { db } from "./db";
import { advanceFlows } from "./flow";
import { STUDIO } from "./mode";
import { writeNext } from "./proposal-writer";

/** True where demos and analyses can be started: your computer, or the live site with the API on. */
export async function canGenerate() {
  return STUDIO || ((await claudeMode(db)).api && hasApiKey());
}

const state = globalThis as unknown as { claudeRunner?: boolean };

/** Works through what is queued, after the reply has gone. Does nothing on your computer: the worker does it there. */
export function kickOnline() {
  if (!STUDIO) after(run);
}

async function run() {
  if (state.claudeRunner) return;
  state.claudeRunner = true;
  try {
    // Anything a restart of the site left half done.
    await requeueStale(db);
    const old = new Date(Date.now() - 20 * 60_000);
    await db.demo.updateMany({ where: { buildStatus: "BUILDING", updatedAt: { lt: old } }, data: { buildStatus: "QUEUED" } });
    await db.proposal.updateMany({ where: { status: "GENERATING", updatedAt: { lt: old } }, data: { status: "QUEUED" } });
    for (;;) {
      const { api, model } = await applyClaudeMode(db);
      const claude = api && hasApiKey();
      // Moves each "analyze, then write" request on to its next step.
      if (claude) await advanceFlows(db);
      const did = (await analyzeNext(db, model)) ?? (claude ? (await writeNext(db)) ?? (await buildNext(db)) : null);
      if (did === null) return;
    }
  } catch (e) {
    console.error("online runner:", (e as Error).message.slice(0, 300));
  } finally {
    state.claudeRunner = false;
  }
}
