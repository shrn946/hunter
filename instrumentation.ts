// On the hosted site, checks for due scheduled emails every minute while the server is running.
// On your computer the worker (scripts/worker.ts) does it instead.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.STUDIO_TOOLS === "1") return;
  const state = globalThis as unknown as { scheduler?: NodeJS.Timeout };
  state.scheduler ??= setInterval(async () => {
    try {
      const [{ db }, { runDue }] = await Promise.all([import("./lib/db"), import("./lib/scheduler")]);
      await runDue(db);
      // Queued analyses and emails that a restart interrupted.
      const { runOnline } = await import("./lib/online");
      await runOnline();
    } catch (e) {
      console.error("scheduled email:", (e as Error).message.slice(0, 300));
    }
  }, 60_000);
}
