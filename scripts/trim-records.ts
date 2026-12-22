// Keeps the newest 20 businesses in the saved searches (All records). Saves a copy of everything it removes to raw/ first.
import { mkdirSync, writeFileSync } from "node:fs";
import { db } from "@/lib/db";
import { savedSearches, trimRecords } from "@/lib/search-history";

(async () => {
  const before = await savedSearches(db);
  mkdirSync("raw", { recursive: true });
  const file = `raw/saved-searches-backup-${new Date().toISOString().slice(0, 10)}.json`;
  writeFileSync(file, JSON.stringify(before));
  console.log(`backup: ${file} (${before.length} searches, ${before.reduce((n, s) => n + s.results.length, 0)} results)`);
  console.log("removed:", await trimRecords(db, 20));
  const after = await savedSearches(db);
  console.log(`now: ${after.length} searches, ${after.reduce((n, s) => n + s.results.length, 0)} results`);
  process.exit(0);
})();
