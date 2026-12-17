// Adds the rows of a spreadsheet as leads: one client and one pending demo record each.
// Usage: npx tsx --env-file=.env scripts/import-leads.ts <file.xlsx|file.csv> [--dry]
// It works on the database in DATABASE_URL, which is the live one unless you point it elsewhere.
import { PrismaClient } from "@prisma/client";
import * as XLSX from "xlsx";
import { limited } from "../lib/db-url";
import { checkRows, importRows } from "../lib/import";
import { parseRows } from "../lib/import-parse";

const file = process.argv[2];
const dry = process.argv.includes("--dry");
if (!file) {
  console.log("Give the spreadsheet: npx tsx --env-file=.env scripts/import-leads.ts raw/leads.xlsx [--dry]");
  process.exit(1);
}

const db = new PrismaClient({ datasources: { db: { url: limited(process.env.DATABASE_URL) } } });

async function main() {
  const book = XLSX.readFile(file);
  const sheet = book.Sheets[book.SheetNames[0]];
  const rows = parseRows(XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: "", raw: false }));
  const checked = await checkRows(db, rows);

  const counts: Record<string, number> = {};
  for (const r of checked) counts[r.state] = (counts[r.state] ?? 0) + 1;
  console.log(`${rows.length} rows read from ${file}:`, counts);
  console.log("with a website:", rows.filter((r) => r.websiteUrl).length, "| with a phone:", rows.filter((r) => r.phone).length, "| with an email:", rows.filter((r) => r.email).length);
  for (const r of checked.filter((c) => c.state === "invalid" || c.state === "duplicate")) console.log(`  not added: ${r.businessName || "(no name)"}: ${r.note}`);
  if (dry) return console.log("Dry run: nothing was saved.");

  // The import step takes every waiting row, so it must start from an empty list.
  const waiting = await db.importRow.count();
  if (waiting) throw new Error(`${waiting} rows are already waiting under Imported Websites. Import or remove them first.`);

  const user = (await db.user.findUnique({ where: { email: process.env.ADMIN_EMAIL ?? "" } })) ?? (await db.user.findFirst());
  if (!user) throw new Error("No user exists to record the import under.");
  const start = Date.now();
  // A millisecond apart, so the list keeps the order of the file.
  await db.importRow.createMany({ data: checked.filter((r) => r.state === "ready").map(({ state: _s, note: _n, ...r }, i) => ({ ...r, createdAt: new Date(start + i) })) });
  const added = await importRows(db, user.id);
  console.log(`${added} leads added.`);
}

main().catch((e) => { console.error("Failed:", String(e.message).replace(/mysql:\/\/\S+/g, "").slice(0, 400)); process.exitCode = 1; }).finally(() => db.$disconnect());
