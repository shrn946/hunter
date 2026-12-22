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

/** Keeps the last 100 searches, and (see trimRecords) the newest 20 businesses. The same search run again replaces the earlier copy. */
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
  await trimRecords(db);
}

/** The same business key the All records table uses. */
export const recordKey = (r: Candidate) => (r.website || r.name).toLowerCase().replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");

/** All records keeps only the newest `max` businesses; older ones are dropped from the saved searches (the client list is not touched). Returns how many were removed. */
export async function trimRecords(db: PrismaClient, max = 20): Promise<number> {
  const list = await savedSearches(db);
  const seen = new Set<string>();
  let removed = 0;
  for (const s of list) {
    const keep = s.results.filter((r) => {
      const k = recordKey(r);
      if (seen.has(k)) return true; // a repeat of one already kept (or counted)
      if (seen.size >= max) return false;
      seen.add(k);
      return true;
    });
    if (keep.length === s.results.length) continue;
    removed += s.results.length - keep.length;
    if (keep.length) await db.setting.update({ where: { key: PREFIX + s.id }, data: { value: JSON.stringify({ ...s, results: keep }) } });
    else await db.setting.delete({ where: { key: PREFIX + s.id } });
  }
  return removed;
}
