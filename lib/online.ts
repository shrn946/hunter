// The live site has no worker process, so it does the queued work itself: it reads websites (pages and TinyFish, no
// browser) and writes emails with the Claude API. Demos are still built on your computer only.
import "server-only";

import { after } from "next/server";
import { requeueStale, analyzeNext } from "./analysis-queue";
import { hasApiKey } from "./claude-api";
import { applyClaudeMode, claudeMode } from "./claude-mode";
import { db } from "./db";
import { advanceFlows } from "./flow";
import { STUDIO } from "./mode";
import { writeNext } from "./proposal-writer";

/** True where demos can be started: your computer only. */
export async function canGenerate() {
  return STUDIO;
}

/** True where an email can be written: your computer (Claude CLI or API), or the live site with an API key. */
export async function canWriteEmail() {
  if (STUDIO) return true;
  const mode = await claudeMode(db);
  return mode.api && hasApiKey();
}

const state = globalThis as unknown as { claudeRunner?: boolean };

/** Works through what is queued, after the reply has gone. Does nothing on your computer: the worker does it there. */
export function kickOnline() {
  if (!STUDIO) after(runOnline);
}

export async function runOnline() {
  if (STUDIO || state.claudeRunner) return;
  state.claudeRunner = true;
  try {
    // Anything a restart of the site left half done.
    await requeueStale(db);
    await db.proposal.updateMany({ where: { status: "GENERATING", updatedAt: { lt: new Date(Date.now() - 20 * 60_000) } }, data: { status: "QUEUED" } });
    for (;;) {
      const mode = await applyClaudeMode(db);
      const claude = mode.api && hasApiKey();
      await advanceFlows(db, claude);
      const analysed = await analyzeNext(db, mode.model);
      const written = claude ? await writeNext(db) : null;
      if (analysed === null && written === null) return;
    }
  } catch (e) {
    console.error("online runner:", (e as Error).message.slice(0, 300));
  } finally {
    state.claudeRunner = false;
  }
}
