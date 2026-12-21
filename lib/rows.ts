// The Clients list, the same on your computer and the live site: the businesses in the database, newest first.
// On your computer, rows of the spreadsheets in raw/ that are not added yet come before them.
import "server-only";

import { db } from "./db";
import { leadKey } from "./import";
import { STUDIO } from "./mode";
import { readSource, type Origin, type SourceRow } from "./source-file";
import { toUrl } from "./urls";

/** A Setting per client: where it came from ("excel", "search"), as the live site has no files to tell. */
export const fromKey = (clientId: string) => `from:${clientId}`;

export async function allRows() {
  const source = STUDIO ? readSource() : { files: [] as string[], rows: [] as SourceRow[], errors: [] as string[], duplicates: 0 };
  const [clients, marks] = await Promise.all([
    db.client.findMany({ orderBy: [{ createdAt: "desc" }, { id: "desc" }] }),
    db.setting.findMany({ where: { key: { startsWith: "from:" } } }),
  ]);
  const inFiles = new Map(source.rows.map((r) => [r.key, r]));
  const marked = new Map(marks.map((m) => [m.key, m.value.split(",") as Origin[]]));
  const added = new Map<string, SourceRow>();
  for (const c of clients) {
    const key = leadKey(c.businessName, c.websiteUrl, c.phone);
    if (added.has(key)) continue;
    const file = inFiles.get(key);
    added.set(key, file ?? {
      key, url: toUrl(c.websiteUrl ?? "") || "", from: marked.get(fromKey(c.id)) ?? [],
      businessName: c.businessName, websiteUrl: c.websiteUrl ?? "", email: c.email ?? "", phone: c.phone ?? "", location: c.location ?? "",
      socialLinks: Array.isArray(c.socialLinks) ? (c.socialLinks as string[]).join(" ") : "",
    });
  }
  const waiting = source.rows.filter((r) => !added.has(r.key));
  return { files: source.files, errors: source.errors, waiting: waiting.length, rows: [...waiting, ...added.values()] };
}
