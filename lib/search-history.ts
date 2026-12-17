// Past searches, kept in the database, so looking at one again costs no search credit, here or on the live site.
import type { PrismaClient } from "@prisma/client";
import type { Candidate } from "./lead-search";

export type SavedSearch = { id: string; at: string; what: string; where: string; results: Candidate[] };

const PREFIX = "search:";

/** Newest first. */
export async function savedSearches(db: PrismaClient): Promise<SavedSearch[]> {
  const rows = await db.setting.findMany({ where: { key: { startsWith: PREFIX } } });
  return rows.map((r) => JSON.parse(r.value) as SavedSearch).sort((a, b) => b.at.localeCompare(a.at));
}

/** Keeps the last 100. The same search run again replaces the earlier copy. */
export async function saveSearch(db: PrismaClient, what: string, where: string, results: Candidate[], at = new Date()) {
  const list = await savedSearches(db);
  const entry: SavedSearch = { id: at.getTime().toString(36), at: at.toISOString(), what, where, results };
  // A Settings value holds 64 KB.
  while (Buffer.byteLength(JSON.stringify(entry)) > 60_000) entry.results = entry.results.slice(0, -1);
  const kept = list.filter((s) => s.what !== what || s.where !== where);
  const gone = [...list.filter((s) => !kept.includes(s)), ...kept.slice(99)];
  if (gone.length) await db.setting.deleteMany({ where: { key: { in: gone.map((s) => PREFIX + s.id) } } });
  const key = PREFIX + entry.id;
  const value = JSON.stringify(entry);
  await db.setting.upsert({ where: { key }, create: { key, value }, update: { value } });
}
