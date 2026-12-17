"use client";

import Link from "next/link";
import { useState } from "react";
import { useRun, useSelection } from "@/components/studio/shared";
import { CATEGORIES } from "@/lib/categories";
import { addLeadsAction, findLeadsAction, openSearchAction, type Found } from "@/lib/flow-actions";
import { citiesAction, statesAction } from "@/lib/place-actions";

const shown = (url: string) => url.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "");

type Country = { code: string; name: string };
const OTHER = "other";

export type Past = { id: string; label: string; count: number; at: string };

export function Finder({ countries, startStates, history, local }: { local: boolean; countries: Country[]; startStates: string[]; history: Past[] }) {
  const search = useRun();
  const add = useRun();
  const [form, setForm] = useState({ category: "", other: "", country: "AU", state: "", city: "", area: "", amount: 5 as 5 | 20 | 40 | 60, maps: true, web: true, add: true });
  const [states, setStates] = useState(startStates);
  const [cities, setCities] = useState<string[]>([]);
  const [results, setResults] = useState<(Found & { id: string })[]>([]);
  const pick = useSelection(results.filter((r) => !r.have).map((r) => r.id));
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

  function show(action: () => ReturnType<typeof findLeadsAction>) {
    search.run(async () => {
      const found = await action();
      setResults(found.results.map((r, i) => ({ ...r, id: `${i}` })));
      pick.clear();
      return found;
    });
  }

  function find(e: React.FormEvent) {
    e.preventDefault();
    const { category, other, area, city, state, country, amount, maps, web, add: addThem } = form;
    const where = [area.trim(), city, state, countries.find((c) => c.code === country)?.name].filter(Boolean).join(", ");
    show(() => findLeadsAction({ what: category === OTHER ? other : category, where, amount, maps, web, add: addThem }));
  }

  function addPicked() {
    const chosen = results.filter((r) => pick.selected.includes(r.id));
    add.run(() => addLeadsAction(chosen), () => {
      setResults((all) => all.map((r) => (pick.selected.includes(r.id) ? { ...r, have: true } : r)));
      pick.clear();
    });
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
        <label className="inline-flex items-center gap-1.5 py-3 text-sm font-semibold text-ink"><input type="checkbox" checked={form.add} onChange={(e) => set({ add: e.target.checked })} />Add new ones to {local ? "Clients" : "Leads"} automatically</label>
        <button className="btn" disabled={search.pending}>{search.pending ? "Searching..." : "Search"}</button>
      </form>
      {history.length > 0 && (
        <details className="mb-5 border-t-4 border-brand bg-white px-5 py-3">
          <summary className="cursor-pointer text-sm font-semibold text-ink">Saved searches ({history.length})</summary>
          <ul className="mt-2 max-h-72 divide-y divide-mist overflow-y-auto text-sm">
            {history.map((h) => (
              <li key={h.id} className="flex flex-wrap items-center gap-x-4 py-2">
                <button type="button" className="text-left font-semibold text-brand underline" disabled={search.pending} onClick={() => show(() => openSearchAction(h.id))}>{h.label}</button>
                <span className="text-xs">{h.count} results, {h.at}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
      {search.notice}
      {add.notice}
      {results.length > 0 && (
        <>
          <div className="sticky top-0 z-10 mb-3 flex flex-wrap items-center gap-4 border-t-4 border-accent bg-white px-4 py-3">
            <button className="btn" disabled={add.pending || !pick.selected.length} onClick={addPicked}>{add.pending ? "Adding..." : `Add ${pick.selected.length || ""} to ${local ? "Clients" : "Leads"}`}</button>
            <Link href={local ? "/workflow" : "/leads"} className="text-sm font-semibold text-brand underline">Open {local ? "Clients" : "Leads"}</Link>
            <span className="ml-auto text-sm font-semibold text-ink">{results.length} records, {results.filter((r) => r.have).length} already in your list</span>
          </div>
          <div className="overflow-x-auto border-t-4 border-brand bg-white">
            <table className="w-full min-w-[760px] text-left text-sm [&_td]:px-3 [&_td]:py-3 [&_td]:align-top [&_th]:px-3 [&_th]:py-3 [&_tr]:border-b [&_tr]:border-mist">
              <thead><tr className="font-display uppercase tracking-[0.1em] text-ink"><th className="w-8">{pick.all}</th><th className="w-10">#</th><th>Business</th><th>Phone</th><th>Address</th><th>Found on</th></tr></thead>
              <tbody>
                {results.map((r, i) => (
                  <tr key={r.id} className={r.have ? "text-slate2" : ""}>
                    <td>{r.have ? null : pick.box(r.id, r.name)}</td>
                    <td>{i + 1}</td>
                    <td className="max-w-80">
                      <span className="font-semibold text-ink">{r.name}</span>
                      {r.have && <span className="ml-2 text-xs font-semibold text-brand">In your list</span>}
                      {r.website ? <a href={r.website} target="_blank" rel="noreferrer" className="block truncate text-xs underline">{shown(r.website)}</a> : <span className="block text-xs text-amber-700">no website</span>}
                    </td>
                    <td className="whitespace-nowrap">{r.phone || "-"}</td>
                    <td className="max-w-72">{r.address || "-"}</td>
                    <td className="whitespace-nowrap">{r.source}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
