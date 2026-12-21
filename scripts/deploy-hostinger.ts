// Deploys to Hostinger only (no commit, no GitHub). Run: npx tsx --env-file=.env scripts/deploy-hostinger.ts
import { pushState, startPush } from "../lib/publish";

async function main() {
  const first = await startPush("deploy", false);
  console.log(first.message);
  let last = "";
  for (;;) {
    await new Promise((r) => setTimeout(r, 5000));
    const s = pushState();
    const line = s?.steps.map((x) => `${x.name}: ${x.state}${x.note ? ` (${x.note})` : ""}`).join(" | ") ?? "";
    if (line !== last) { console.log(line); last = line; }
    if (!s || s.done) { console.log(s?.ok ? "DEPLOYED" : `FAILED: ${s?.message}`); process.exit(s?.ok ? 0 : 1); }
  }
}
void main();
