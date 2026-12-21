// The leads come from the spreadsheets in raw/. They are only ever read here; uploading adds new files.
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import * as XLSX from "xlsx";
import { parseRows, type Row } from "./import-parse";
import { leadKey } from "./import";
import { toUrl } from "./urls";

/** "search": added from the Search page. "excel": from a spreadsheet you put or uploaded in raw/. */
export type Origin = "excel" | "search";
export type SourceRow = Row & { key: string; url: string; from: Origin[] };

export const rawDir = () => path.resolve(process.env.RAW_DIR || path.join(process.cwd(), "raw"));
const supported = (name: string) => /\.(xlsx|xls|csv)$/i.test(name) && !name.startsWith("~$");

/** Newest first. Anything that is not a spreadsheet is never opened. */
function sourceFiles() {
  try {
    return readdirSync(rawDir()).filter(supported).map((f) => path.join(rawDir(), f)).sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);
  } catch {
    return [];
  }
}

/** Every row of every sheet of one spreadsheet. */
export function parseBook(name: string, data: Buffer) {
  const book = /\.csv$/i.test(name) ? XLSX.read(data.toString("utf8"), { type: "string", raw: true }) : XLSX.read(data);
  return book.SheetNames.flatMap((n) => parseRows(XLSX.utils.sheet_to_json<unknown[]>(book.Sheets[n], { header: 1, raw: false, defval: "" })));
}

export function readSource() {
  const rows = new Map<string, SourceRow>();
  const files: string[] = [];
  const errors: string[] = [];
  let duplicates = 0;
  for (const file of sourceFiles()) {
    try {
      for (const row of parseBook(file, readFileSync(file))) {
        if (!row.businessName.trim()) continue;
        const url = toUrl(row.websiteUrl);
        const key = leadKey(row.businessName, url, row.phone);
        const origin: Origin = path.basename(file) === SEARCH_FILE ? "search" : "excel";
        const known = rows.get(key);
        if (!known) rows.set(key, { ...row, key, url, from: [origin] });
        else {
          duplicates++;
          if (!known.from.includes(origin)) known.from.push(origin);
        }
      }
      files.push(path.basename(file));
    } catch (e) {
      errors.push(`${path.basename(file)} could not be read: ${(e as Error).message.slice(0, 120)}`);
    }
  }
  return { files, rows: [...rows.values()], duplicates, errors };
}

/** Saves an uploaded spreadsheet. A file with the same name gets a number, so nothing is overwritten. */
export function saveSource(name: string, data: Buffer) {
  const clean = path.basename(name).replace(/[^\w .()-]/g, "_").replace(/^[.~$]+/, "").slice(-100);
  if (!supported(clean)) throw new Error("Upload an Excel (.xlsx, .xls) or CSV file.");
  mkdirSync(rawDir(), { recursive: true });
  const { name: base, ext } = path.parse(clean);
  let target = path.join(rawDir(), clean);
  for (let i = 2; existsSync(target); i++) target = path.join(rawDir(), `${base} (${i})${ext}`);
  writeFileSync(target, data, { flag: "wx" });
  return path.basename(target);
}

const SEARCH_FILE = "search-leads.csv";

/** Adds leads found by Search to their own spreadsheet in raw/, so they are listed with the rest. */
export function appendLeads(leads: { name: string; website: string; phone: string; address: string }[]) {
  const file = path.join(rawDir(), SEARCH_FILE);
  const old = existsSync(file) ? XLSX.utils.sheet_to_json<string[]>(XLSX.read(readFileSync(file, "utf8"), { type: "string", raw: true }).Sheets.Sheet1, { header: 1, raw: false, defval: "" }).slice(1) : [];
  // A leading = + - @ would run as a formula if the file were opened in Excel. Phone numbers start with +, so only names and addresses are cleaned.
  const plain = (value: string) => value.replace(/^[=+\-@\t\r]+/, "").trim();
  const rows = [...old, ...leads.map((l) => [plain(l.name), l.phone, l.website, plain(l.address)])];
  mkdirSync(rawDir(), { recursive: true });
  writeFileSync(file, XLSX.utils.sheet_to_csv(XLSX.utils.aoa_to_sheet([["Name", "Phone", "Domain", "Address"], ...rows])), "utf8");
}
