import Link from "next/link";

export function Filters({ q, status, options, path }: { q: string; status: string; options: Record<string, string>; path: string }) {
  return (
    <form action={path} className="mb-6 flex flex-wrap gap-3">
      <input name="q" defaultValue={q} placeholder="Search" aria-label="Search" className="field max-w-xs" />
      <select name="status" defaultValue={status} aria-label="Status" className="field max-w-52">
        <option value="">All statuses</option>
        {Object.entries(options).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
      </select>
      <button type="submit" className="btn">Filter</button>
      {(q || status) && <Link href={path} className="self-center text-sm underline">Clear</Link>}
    </form>
  );
}

export function Table({ head, children }: { head: string[]; children: React.ReactNode }) {
  return (
    <div className="overflow-x-auto border-t-4 border-brand bg-white">
      <table className="w-full min-w-[640px] text-left text-sm [&_td]:px-4 [&_td]:py-3 [&_th]:px-4 [&_th]:py-3 [&_tr]:border-b [&_tr]:border-mist">
        <thead>
          <tr className="font-display uppercase tracking-[0.1em] text-ink">{head.map((h) => <th key={h}>{h}</th>)}</tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
