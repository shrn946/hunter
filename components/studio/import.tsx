"use client";

import { parseRows, type Row } from "@/lib/import-parse";
import { addRowsAction, importAction, removeRowsAction, updateRowAction } from "@/lib/studio-actions";
import { useRun, useSelection } from "./shared";
import { panel, small, table } from "./styles";

export function Upload() {
  const { run, pending, notice } = useRun();
  function read(input: HTMLInputElement) {
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    run(async () => {
      if (file.size > 5_000_000) return { ok: false, message: "Use a file under 5 MB." };
      const XLSX = await import("xlsx");
      // CSV is read as text so accented letters survive.
      const book = /\.csv$/i.test(file.name) ? XLSX.read(await file.text(), { type: "string", raw: true }) : XLSX.read(await file.arrayBuffer());
      const rows = book.SheetNames.flatMap((n) => parseRows(XLSX.utils.sheet_to_json<unknown[]>(book.Sheets[n], { header: 1, raw: false, defval: "" })));
      if (!rows.length) return { ok: false, message: "No rows found in that file." };
      return addRowsAction(rows);
    });
  }
  return (
    <div className="border-t-4 border-brand bg-white p-6">
      {notice}
      <label className="block text-sm font-semibold text-ink">
        Excel or CSV file (.xlsx, .xls, .csv), up to 500 rows
        <input type="file" accept=".xlsx,.xls,.csv" disabled={pending} onChange={(e) => read(e.target)} className="field mt-2 font-normal" />
      </label>
      <p className="mt-2 text-sm">Columns are recognised by their headings: website, business name, email, phone, location and social links.</p>
    </div>
  );
}

type Checked = Row & { id: string; state: string; note: string };
const FIELDS: (keyof Row)[] = ["businessName", "websiteUrl", "email", "phone", "location", "socialLinks"];
const HEADS = ["Business", "Website", "Email", "Phone", "Location", "Social links"];
const TONE: Record<string, string> = { ready: "text-ink", existing: "text-brand", duplicate: "text-amber-700", invalid: "text-red-700" };

export function Review({ rows }: { rows: Checked[] }) {
  const { run, pending, notice } = useRun();
  const pick = useSelection(rows.map((r) => r.id));
  const importable = rows.filter((r) => r.state === "ready" || r.state === "existing").length;

  function save(row: Checked, key: keyof Row, value: string) {
    if (value === row[key]) return;
    const next = Object.fromEntries(FIELDS.map((f) => [f, f === key ? value : row[f]]));
    run(() => updateRowAction(row.id, next));
  }

  return (
    <>
      {notice}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <button className="btn" disabled={pending || !importable} onClick={() => run(importAction)}>Import {importable} websites</button>
        <button className={small} disabled={pending || !pick.selected.length} onClick={() => run(() => removeRowsAction(pick.selected), pick.clear)}>Remove selected</button>
        <span className="text-sm">{rows.filter((r) => r.state === "duplicate").length} duplicates, {rows.filter((r) => r.state === "invalid").length} invalid. Edits save when you leave a box.</span>
      </div>
      <div className={panel}>
        <table className={table}>
          <thead><tr><th>{pick.all}</th>{HEADS.map((h) => <th key={h}>{h}</th>)}<th>Check</th></tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={8}>Nothing to review. Upload a file under Add Project.</td></tr>}
            {rows.map((row) => (
              <tr key={row.id}>
                <td>{pick.box(row.id, row.businessName || row.websiteUrl)}</td>
                {FIELDS.map((f, i) => (
                  <td key={f}><input key={row[f]} aria-label={HEADS[i]} name={f} defaultValue={row[f]} onBlur={(e) => save(row, f, e.target.value)} className="w-full min-w-28 border border-slate2/30 px-2 py-1 text-ink" /></td>
                ))}
                <td className={`min-w-40 font-semibold ${TONE[row.state]}`}>{row.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
