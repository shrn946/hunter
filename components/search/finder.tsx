"use client";

import { useState } from "react";
import * as XLSX from "xlsx";
import { useProspects } from "@/components/search/prospects";
import { clean } from "@/components/search/cells";
import { useRun } from "@/components/studio/shared";
import { CATEGORIES } from "@/lib/categories";
import { findLeadsAction, openSearchAction, type Found } from "@/lib/flow-actions";
import { citiesAction, statesAction } from "@/lib/place-actions";

type Country = { code: string; name: string };
const OTHER = "other";

export type Past = { id: string; label: string; count: number; at: string };

const toRows = (list: Found[]) => list.map((r, i) => [i + 1, r.name, r.website, r.email ?? "", r.phone, r.whatsapp ?? "", (r.socials ?? []).join("\n"), r.platform ?? "", r.category ?? "", r.city ?? "", r.state ?? "", r.country ?? "", r.address, r.source]);
const EXPORT_HEAD = ["#", "Business", "Website", "Email", "Phone", "WhatsApp", "Social links", "Platform", "Category", "City", "State", "Country", "Address", "Source"];

/** One saved search as a drop-down. Opening it reads the saved copy (no search credit) and lists it here, with its own Excel export. */
function SavedOne({ h, onShow, busy }: { h: Past; onShow: () => void; busy: boolean }) {
  const [list, setList] = useState<Found[]>();
  const [problem, setProblem] = useState("");
  async function load() {
    if (list) return;
    const r = await openSearchAction(h.id).catch(() => null);
    if (r?.ok) setList(r.results);
    else setProblem(r?.message ?? "Could not open this search.");
  }
  function exportIt() {
    if (!list) return;
    const sheet = XLSX.utils.aoa_to_sheet([EXPORT_HEAD, ...toRows(list)]);
    sheet["!cols"] = EXPORT_HEAD.map((x) => ({ wch: /Website|Social|Address|Email|Business/.test(x) ? 36 : 16 }));
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, "Saved search");
    XLSX.writeFile(book, `${h.label.replace(/[^a-z0-9]+/gi, "-").slice(0, 60)}-${h.at}.xlsx`);
  }
  return (
    <li className="py-2">
      <details onToggle={(e) => (e.currentTarget as HTMLDetailsElement).open && void load()}>
        <summary className="cursor-pointer font-semibold text-brand">{h.label} <span className="text-xs font-normal text-ink">({h.count} results, {h.at})</span></summary>
        <div className="mt-2">
          {problem && <p className="text-sm font-semibold text-red-700">{problem}</p>}
          {!list && !problem && <p className="text-xs">Opening...</p>}
          {list && (
            <>
              <div className="mb-2 flex flex-wrap gap-2">
                <button type="button" className="border border-brand px-3 py-1.5 text-xs font-semibold text-brand hover:bg-brand hover:text-white" onClick={exportIt}>Export to Excel</button>
                <button type="button" className="border border-slate2/50 px-3 py-1.5 text-xs font-semibold text-ink hover:border-brand disabled:opacity-50" disabled={busy} onClick={onShow}>Show in results</button>
              </div>
              <div className="max-h-80 overflow-auto border border-mist">
                <table className="w-full min-w-[640px] text-left text-xs [&_td]:px-2 [&_td]:py-1.5 [&_td]:align-top [&_th]:px-2 [&_th]:py-1.5 [&_tr]:border-b [&_tr]:border-mist">
                  <thead><tr className="font-display uppercase tracking-[0.08em] text-ink"><th>#</th><th>Business</th><th>Email</th><th>Phone</th><th>Category</th><th>Address</th></tr></thead>
                  <tbody>
                    {list.map((r, i) => (
                      <tr key={i}>
                        <td className="text-slate2">{i + 1}</td>
                        <td>{r.name}{r.website && <a href={r.website} target="_blank" rel="noreferrer" className="block break-all text-brand underline">{clean(r.website)}</a>}</td>
                        <td className="break-all">{r.email || "-"}</td>
                        <td className="whitespace-nowrap">{r.phone || "-"}</td>
                        <td>{r.category || "-"}</td>
                        <td>{r.address || "-"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </details>
    </li>
  );
}

export function Finder({ countries, startStates, history, before }: { countries: Country[]; startStates: string[]; history: Past[]; before?: React.ReactNode }) {
  const search = useRun();
  const prospects = useProspects();
  const [form, setForm] = useState({ category: "", other: "", country: "AU", state: "", city: "", area: "", amount: 5 as 5 | 20 | 40 | 60, maps: false, web: true, add: false, basic: true, contactout: false });
  const [states, setStates] = useState(startStates);
  const [cities, setCities] = useState<string[]>([]);
  const [saved, setSaved] = useState("");
  const set = (part: Partial<typeof form>) => setForm((now) => ({ ...now, ...part }));
  const label = "block text-sm font-semibold text-ink";

  // Choosing a country loads its states, and choosing a state its cities. A late answer for an old choice is dropped.
  async function chooseCountry(country: string) {
    set({ country, state: "", city: "" });
    setStates([]);
    setCities([]);
    const list = await statesAction(country);
    setForm((now) => (now.country === country ? (setStates(list), now) : now));
  }
  async function chooseState(state: string) {
    set({ state, city: "" });
    setCities([]);
    if (!state) return;
    const list = await citiesAction(form.country, state);
    setForm((now) => (now.state === state ? (setCities(list), now) : now));
  }

  /** Runs a search or opens a saved one. What is found and not in your list yet appears at the top of the table below. */
  function show(action: () => ReturnType<typeof findLeadsAction>) {
    search.run(async () => {
      const found = await action();
      prospects?.show(found.results);
      return found;
    });
  }

  function find(e: React.FormEvent) {
    e.preventDefault();
    const { category, other, area, city, state, country, amount, maps, web, add: addThem, basic, contactout } = form;
    const where = [area.trim(), city, state, countries.find((c) => c.code === country)?.name].filter(Boolean).join(", ");
    const name = category === OTHER ? other : Object.values(CATEGORIES).flatMap((g) => Object.entries(g)).find(([, term]) => term === category)?.[0] ?? category;
    show(() => findLeadsAction({ what: category === OTHER ? other : category, where, amount, maps, web, add: addThem, basic, contactout, state, city, category: name, country: countries.find((c) => c.code === country)?.name }));
  }

  return (
    <>
      <form onSubmit={find} className="mb-5 flex flex-wrap items-end gap-4 border-t-4 border-accent bg-white p-5">
        <label className={`${label} min-w-56 flex-1`}>Category
          <select required value={form.category} onChange={(e) => set({ category: e.target.value })} className="field mt-1 font-normal">
            <option value="">Choose a category</option>
            {Object.entries(CATEGORIES).map(([group, items]) => (
              <optgroup key={group} label={group}>{Object.entries(items).map(([name, term]) => <option key={name} value={term}>{name}</option>)}</optgroup>
            ))}
            <option value={OTHER}>Something else...</option>
          </select>
        </label>
        {form.category === OTHER && <label className={`${label} min-w-56 flex-1`}>Type of business<input required minLength={2} maxLength={100} value={form.other} onChange={(e) => set({ other: e.target.value })} placeholder="lawyers" className="field mt-1 font-normal" /></label>}
        <label className={`${label} min-w-48 flex-1`}>Country
          <select value={form.country} onChange={(e) => chooseCountry(e.target.value)} className="field mt-1 font-normal">{countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</select>
        </label>
        <label className={`${label} min-w-48 flex-1`}>State or region
          <select value={form.state} onChange={(e) => chooseState(e.target.value)} disabled={!states.length} className="field mt-1 font-normal">
            <option value="">Any</option>
            {states.map((s) => <option key={s}>{s}</option>)}
          </select>
        </label>
        <label className={`${label} min-w-48 flex-1`}>City
          <select value={form.city} onChange={(e) => set({ city: e.target.value })} disabled={!cities.length} className="field mt-1 font-normal">
            <option value="">{form.state ? "Any" : "Choose a state first"}</option>
            {cities.map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
        <label className={`${label} min-w-48 flex-1`}>Suburb or small town (optional)<input maxLength={60} value={form.area} onChange={(e) => set({ area: e.target.value })} placeholder="Richmond" className="field mt-1 font-normal" /></label>
        <label className={label}>Results from each
          <select value={form.amount} onChange={(e) => set({ amount: Number(e.target.value) as 5 | 20 | 40 | 60 })} className="field mt-1 font-normal">{[5, 20, 40, 60].map((n) => <option key={n}>{n}</option>)}</select>
        </label>
        <fieldset className="text-sm">
          <legend className={label}>Search with</legend>
          <label className="mr-4 inline-flex items-center gap-1.5 py-3"><input type="checkbox" checked={form.maps} onChange={(e) => set({ maps: e.target.checked })} />Google Maps (SerpApi)</label>
          <label className="inline-flex items-center gap-1.5 py-3"><input type="checkbox" checked={form.web} onChange={(e) => set({ web: e.target.checked })} />Web (TinyFish)</label>
        </fieldset>
        <label className="inline-flex items-center gap-1.5 py-3 text-sm font-semibold text-ink"><input type="checkbox" checked={form.add} onChange={(e) => set({ add: e.target.checked })} />Add new ones to your list automatically</label>
        <label className="inline-flex items-center gap-1.5 py-3 text-sm font-semibold text-ink"><input type="checkbox" checked={form.basic} onChange={(e) => set({ basic: e.target.checked })} />Basic analysis (free, no AI)</label>
        <label className="inline-flex items-center gap-1.5 py-3 text-sm font-semibold text-ink"><input type="checkbox" checked={form.contactout} onChange={(e) => set({ contactout: e.target.checked })} />ContactOut (uses credits, up to 10)</label>
        <button className="btn" disabled={search.pending}>{search.pending ? "Searching..." : "Search"}</button>
      </form>
      {search.notice}
      {before}
      {history.length > 0 && (
        <details className="mb-5 border-t-4 border-brand bg-white px-5 py-3">
          <summary className="cursor-pointer text-sm font-semibold text-ink">Saved searches ({history.length})</summary>
          <input type="search" aria-label="Find a saved search" placeholder="Find a saved search" value={saved} onChange={(e) => setSaved(e.target.value)} className="field mt-2 w-full max-w-sm py-2" />
          <ul className="mt-2 max-h-[32rem] divide-y divide-mist overflow-y-auto text-sm">
            {history.filter((h) => h.label.toLowerCase().includes(saved.trim().toLowerCase())).map((h) => (
              <SavedOne key={h.id} h={h} onShow={() => show(() => openSearchAction(h.id))} busy={search.pending} />
            ))}
          </ul>
        </details>
      )}
    </>
  );
}
