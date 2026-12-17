// Past searches, kept in raw/searches.json on this computer, so looking at one again costs no search credit.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import type { Candidate } from "./lead-search";
import { rawDir } from "./source-file";

export type SavedSearch = { id: string; at: string; what: string; where: string; results: Candidate[] };

const file = () => path.join(rawDir(), "searches.json");

/** Newest first. */
export function savedSearches(): SavedSearch[] {
  try {
    return JSON.parse(readFileSync(file(), "utf8"));
  } catch {
    return [];
  }
}

/** Keeps the last 100. The same search run again replaces the earlier copy. */
export function saveSearch(what: string, where: string, results: Candidate[]) {
  const entry = { id: Date.now().toString(36), at: new Date().toISOString(), what, where, results };
  const list = [entry, ...savedSearches().filter((s) => s.what !== what || s.where !== where)].slice(0, 100);
  mkdirSync(rawDir(), { recursive: true });
  writeFileSync(file(), JSON.stringify(list));
}
