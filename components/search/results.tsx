"use client";

// The results of a search: businesses not in your list yet, one table, with the same cells as the Clients table.
import * as XLSX from "xlsx";
import { SocialIcon } from "@/components/icons";
import { AnalyzeIcon } from "@/components/icons";
import { IconButton } from "@/components/workflow/icon-button";
import { Dash, EmailCell, PhoneCell, PlatformBadge, SOCIAL_NAME, shown } from "@/components/search/cells";
import { useProspects } from "@/components/search/prospects";


export function Results() {
  const pros = useProspects();
  if (!pros) return null;
  const list = pros.prospects;
  function exportExcel() {
    const head = ["Business", "Website", "Email", "Phone", "Category", "City", "State", "Country", "Platform", "Social links"];
    const sheet = XLSX.utils.aoa_to_sheet([head, ...list.map((p) => [p.name, p.website, p.email ?? "", p.phone, p.category ?? "", p.city ?? "", p.state ?? "", p.country ?? "", p.platform ?? "", (p.socials ?? []).join("\n")])]);
    sheet["!cols"] = head.map((h) => ({ wch: /Website|Email|Social|Business/.test(h) ? 36 : 18 }));
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, "Results");
    XLSX.writeFile(book, `search-results-${new Date().toISOString().slice(0, 10)}.xlsx`);
  }
  if (!list.length) return <p className="mb-4 text-sm">No results yet. Search above, or open a saved search.</p>;
  return (
    <section className="mb-5">
      <p className="mb-3 flex flex-wrap items-center gap-3 border-l-4 border-amber-600 bg-white px-4 py-3 text-sm font-semibold text-ink">
        {list.length} business{list.length > 1 ? "es" : ""} found, not in your list yet.
        <button type="button" className="border border-brand px-3 py-1.5 text-xs font-semibold text-brand hover:bg-brand hover:text-white disabled:opacity-50" disabled={pros.pending} onClick={() => pros.addAll()}>Add all {list.length} to your list</button>
        <button type="button" className="border border-slate2/50 px-3 py-1.5 text-xs font-semibold text-ink hover:border-brand" onClick={exportExcel}>Export to Excel</button>
      </p>
      {pros.notice}
      <div className="overflow-x-auto border-t-4 border-brand bg-white">
        <table className="w-full min-w-[760px] text-left text-sm [&_td]:px-3 [&_td]:py-3 [&_td]:align-top [&_th]:px-3 [&_th]:py-3 [&_tr]:border-b [&_tr]:border-mist">
          <thead><tr className="font-display uppercase tracking-[0.1em] text-ink"><th className="w-10">#</th><th>Business</th><th>Category</th><th>Contact</th><th>Platform</th><th>Actions</th></tr></thead>
          <tbody>
        {list.map((p, i) => (
          <tr key={p.id}>
                        <td className="text-slate2">{i + 1}</td>
            <td className="max-w-72">
              <span className="font-semibold text-ink [overflow-wrap:anywhere]">{p.name}</span>
              {p.website ? <a href={p.website} target="_blank" rel="noreferrer" title={p.website} className="block truncate text-xs underline">{shown(p.website)}</a> : <span className="block text-xs text-amber-700">No website</span>}
            </td>
            <td className="max-w-40 text-xs">{[p.category, p.city, p.state, p.country].filter(Boolean).join(" · ") || <Dash />}</td>
            <td className="max-w-80 space-y-2">
              <EmailCell r={p} onAdd={pros.addEmail} onRemove={pros.removeEmail} busy={pros.pending} />
              <PhoneCell r={p} onAdd={pros.addPhone} onMark={pros.markWa} onRemove={pros.removePhone} onCheck={pros.checkWa} busy={pros.pending} />
              {!!p.socials?.length && <span className="flex flex-wrap gap-2">{p.socials.map((u) => <a key={u} href={u} target="_blank" rel="noreferrer" title={SOCIAL_NAME(u)} aria-label={SOCIAL_NAME(u)} className="text-brand hover:text-ink"><SocialIcon name={SOCIAL_NAME(u)} /></a>)}</span>}
            </td>
            <td><PlatformBadge platform={p.platform || "Not read"} /></td>
            <td>
              <div className="flex w-max items-center gap-1.5">
                <IconButton label="Add to your list" disabled={pros.pending} onClick={() => pros.addOne(p)}>
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 5v14M5 12h14" /></svg>
                </IconButton>
                {p.website && <IconButton label="Analyze again: reads the website deeply and keeps the emails and phones you added" disabled={pros.pending} onClick={() => pros.again(p)}><AnalyzeIcon /></IconButton>}
              </div>
            </td>
          </tr>
        ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
