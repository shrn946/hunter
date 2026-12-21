// Gives every website already in the list a business category. Run: NODE_OPTIONS=--conditions=react-server npx tsx --env-file=.env scripts/categorize.ts [--dry]
// Saves `autocat:<website key>` settings (the Clients page reads them); websites that fail to load or match nothing are skipped.
import { db } from "../lib/db";
import { readSite } from "../lib/read-site";
import { categorize } from "../lib/site-category";
import { urlKey } from "../lib/urls";

async function main() {
  const dry = process.argv.includes("--dry");
  const urls = new Map<string, string>();
  for (const c of await db.client.findMany({ select: { websiteUrl: true } })) if (c.websiteUrl) urls.set(urlKey(c.websiteUrl), c.websiteUrl);
  for (const a of await db.siteAnalysis.findMany({ select: { websiteUrl: true } })) urls.set(urlKey(a.websiteUrl), a.websiteUrl);
  console.log(`${urls.size} websites`);
  const queue = [...urls];
  const tally: Record<string, number> = {};
  let failed = 0, none = 0;
  async function worker() {
    for (let item = queue.shift(); item; item = queue.shift()) {
      const [key, url] = item;
      try {
        const text = await Promise.race([readSite(url), new Promise<string>((_, no) => setTimeout(() => no(new Error("timeout")), 25000))]);
        const lead = text.split("\n").filter((l) => /^(Title|Description|Headings):/.test(l)).join(" ");
        const category = categorize(lead, text);
        if (!category) { none++; continue; }
        tally[category] = (tally[category] ?? 0) + 1;
        if (!dry) await db.setting.upsert({ where: { key: `autocat:${key}` }, create: { key: `autocat:${key}`, value: category }, update: { value: category } });
      } catch { failed++; }
    }
  }
  await Promise.all(Array.from({ length: 6 }, worker));
  console.log(tally, { noMatch: none, couldNotRead: failed, dry });
  await db.$disconnect();
}
void main();
