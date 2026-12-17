"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useRun } from "@/components/studio/shared";
import { parseRows } from "@/lib/import-parse";
import { analyzeBatchAction, analyzeSingleAction } from "@/lib/analysis-actions";
import { toUrl, urlKey } from "@/lib/urls";

const LOCAL = "Local Machine Required: websites are analysed on your own computer. You can still view and export results here.";

function Local({ studio }: { studio: boolean }) {
  return studio ? null : <p className="mb-4 border-l-4 border-dashed border-slate2 bg-mist px-4 py-3 text-sm font-semibold text-ink">{LOCAL}</p>;
}

const AiBox = ({ checked, onChange, disabled }: { checked: boolean; onChange: (v: boolean) => void; disabled: boolean }) => (
  <label className="flex items-start gap-2 text-sm">
    <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} className="mt-1" />
    <span><span className="font-semibold text-ink">Add Claude&apos;s written review</span><br />A short summary and a list of improvements. Slower: about a minute more per website. The checks, contact details and social links are always included.</span>
  </label>
);

export function SingleForm({ studio }: { studio: boolean }) {
  const { run, pending, notice } = useRun();
  const router = useRouter();
  const [address, setAddress] = useState("");
  const [ai, setAi] = useState(true);
  return (
    <form className="grid max-w-2xl gap-4 border-t-4 border-brand bg-white p-6" onSubmit={(e) => { e.preventDefault(); run(() => analyzeSingleAction(address, ai), () => { setAddress(""); router.refresh(); }); }}>
      <Local studio={studio} />
      {notice}
      <label className="block text-sm font-semibold text-ink">
        Website address
        <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="example.com.au" required maxLength={500} disabled={!studio || pending} className="field mt-1 font-normal" />
      </label>
      <AiBox checked={ai} onChange={setAi} disabled={!studio || pending} />
      <div><button type="submit" className="btn" disabled={!studio || pending || !address.trim()}>{pending ? "Queuing..." : "Analyze website"}</button></div>
    </form>
  );
}

export function BatchUpload({ studio }: { studio: boolean }) {
  const { run, pending, notice } = useRun();
  const router = useRouter();
  const [file, setFile] = useState("");
  const [urls, setUrls] = useState<string[]>([]);
  const [skipped, setSkipped] = useState(0);
  const [problem, setProblem] = useState("");
  const [ai, setAi] = useState(false);

  async function read(input: HTMLInputElement) {
    const chosen = input.files?.[0];
    input.value = "";
    if (!chosen) return;
    setProblem(""); setUrls([]); setSkipped(0); setFile(chosen.name);
    if (chosen.size > 5_000_000) return setProblem("Use a file under 5 MB.");
    try {
      const XLSX = await import("xlsx");
      // CSV is read as text so accented letters survive.
      const book = /\.csv$/i.test(chosen.name) ? XLSX.read(await chosen.text(), { type: "string", raw: true }) : XLSX.read(await chosen.arrayBuffer());
      const cells = book.SheetNames.flatMap((n) => XLSX.utils.sheet_to_json<unknown[]>(book.Sheets[n], { header: 1, raw: false, defval: "" }));
      let found = parseRows(cells).map((r) => toUrl(r.websiteUrl));
      // A sheet with no recognisable headings: take every cell that is a web address.
      if (!found.some(Boolean)) found = cells.flatMap((row) => row.map((c) => toUrl(String(c ?? ""))));
      const seen = new Set<string>();
      const unique = found.filter((u) => u && !seen.has(urlKey(u)) && seen.add(urlKey(u)));
      setUrls(unique);
      setSkipped(found.length - unique.length);
      if (!unique.length) setProblem("No website addresses found in that file.");
    } catch {
      setProblem("That file could not be read. Use .xlsx, .xls or .csv.");
    }
  }

  return (
    <div className="grid max-w-3xl gap-4 border-t-4 border-brand bg-white p-6">
      <Local studio={studio} />
      {notice}
      <label className="block text-sm font-semibold text-ink">
        Excel or CSV file (.xlsx, .xls, .csv)
        <input type="file" accept=".xlsx,.xls,.csv" disabled={!studio || pending} onChange={(e) => read(e.target)} className="field mt-2 font-normal" />
      </label>
      <p className="text-sm">The website column is found by its heading (Website, URL, Domain). Without headings, every web address in the sheet is used. Up to 300 websites at a time.</p>
      {problem && <p role="alert" className="text-sm font-semibold text-red-700">{problem}</p>}
      {urls.length > 0 && (
        <div className="border border-slate2/40 p-4">
          <p className="font-semibold text-ink">{urls.length} website{urls.length > 1 ? "s" : ""} ready from {file}{skipped ? ` (${skipped} duplicates or empty rows skipped)` : ""}</p>
          <ul className="mt-2 max-h-40 overflow-y-auto text-sm">{urls.slice(0, 200).map((u) => <li key={u} className="truncate">{u}</li>)}</ul>
        </div>
      )}
      <AiBox checked={ai} onChange={setAi} disabled={!studio || pending} />
      <div className="flex flex-wrap gap-3">
        <button className="btn" disabled={!studio || pending || !urls.length} onClick={() => run(() => analyzeBatchAction(urls, ai), () => { setUrls([]); setFile(""); router.refresh(); })}>
          {pending ? "Queuing..." : `Analyze ${urls.length || ""} website${urls.length === 1 ? "" : "s"}`.replace("  ", " ")}
        </button>
      </div>
    </div>
  );
}
