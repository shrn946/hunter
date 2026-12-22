"use client";

// Every business from every saved search in one table, with a find box, Excel export and pages.
import { useMemo, useState } from "react";
import * as XLSX from "xlsx";
import { CheckIcon, SocialIcon } from "@/components/icons";
import { clean, SOCIAL_NAME } from "@/components/search/cells";
import { IconButton } from "@/components/workflow/icon-button";
import { addRecordContactAction, checkRecordWhatsAppAction, removeRecordContactAction, updateClientFromRecordAction, type RecContact, type RecPhone } from "@/lib/contact-actions";
import type { AnalyzeSetup } from "@/components/search/analyze-popup";
import { NowClock, SendTimer, type Send } from "@/components/search/send-timer";
import { RecordTools } from "@/components/search/record-tools";
import type { Brand } from "@/lib/email-design";
import type { Reminder } from "@/lib/reminder";
import { addLeadsAction } from "@/lib/flow-actions";
import { markWhatsAppAction } from "@/lib/whatsapp-actions";

export type Rec = { name: string; website: string; email: string; phone: string; phones: RecPhone[]; category: string; place: string; platform: string; socials: string[]; search: string; inList: boolean; send?: Send };

const HEAD = ["#", "Business", "Website", "Email", "Phone", "Category", "Social links"];
const SHOWN = HEAD.filter((h) => h !== "Business" && h !== "Category");
const WA_LOOK = { yes: "border-emerald-600 bg-emerald-50 text-emerald-800", site: "border-emerald-600 bg-emerald-50 text-emerald-800", no: "border-red-600 bg-red-50 text-red-700", "": "border-slate2/50 bg-mist text-muted" };
const idOf = (r: Rec) => r.website || r.name;
const Remove = ({ label, onClick, busy }: { label: string; onClick: () => void; busy: boolean }) => (
  <IconButton small align="left" label={label} disabled={busy} onClick={onClick}><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6L6 18" /></svg></IconButton>
);

/** "+ Add email" / "+ Add phone": one field, saved with the business in the saved searches. */
function AddBox({ r, kind, onDone }: { r: Rec; kind: "email" | "phone"; onDone: (c: RecContact) => void }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const out = await addRecordContactAction(r.website, r.name, kind, text).catch(() => null);
    setBusy(false);
    if (!out?.ok || !out.contact) return setNote(out?.message ?? "Could not save.");
    onDone(out.contact);
    setText(""); setNote(""); setOpen(false);
  }
  if (!open) return <button type="button" className="mt-1 block text-[11px] font-semibold text-brand hover:underline" onClick={() => setOpen(true)}>+ Add {kind}</button>;
  return (
    <form onSubmit={submit} className="mt-1 space-y-1">
      <input autoFocus aria-label={`Extra ${kind} for ${r.name}`} placeholder={kind === "email" ? "name@example.com" : "+61 400 000 000"} value={text} onChange={(e) => setText(e.target.value)} className="field w-full py-1 text-xs" />
      {note && <p className="text-[11px] font-semibold text-red-700">{note}</p>}
      <span className="flex gap-2"><button disabled={busy} className="border border-brand px-2 py-0.5 text-[11px] font-semibold text-brand hover:bg-brand hover:text-white disabled:opacity-50">Add</button><button type="button" className="text-[11px] underline" onClick={() => { setOpen(false); setNote(""); }}>Cancel</button></span>
    </form>
  );
}

export function AllRecords({ records: start, local, live, brand, reminder, setup }: { records: Rec[]; local: boolean; live: string; brand: Brand; reminder: Reminder; setup: AnalyzeSetup }) {
  const [added, setAdded] = useState<string[]>([]);
  const [dirty, setDirty] = useState<string[]>([]);
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState("");
  const [contacts, setContacts] = useState<Record<string, RecContact>>({});
  // What you took off a record, so "Update client list" can take it off the client too.
  const [removed, setRemoved] = useState<Record<string, { emails: string[]; phones: string[] }>>({});
  const records = useMemo(() => start.map((r) => ({ ...r, ...(contacts[idOf(r)] ?? {}) })), [start, contacts]);

  const keep = (r: Rec, c?: RecContact) => { if (!c) return; setContacts((all) => ({ ...all, [idOf(r)]: c })); setDirty((all) => [...new Set([...all, idOf(r)])]); };
  async function guard<T>(r: Rec, job: () => Promise<T>) { setBusy(idOf(r)); setNote(""); try { return await job(); } finally { setBusy(""); } }

  const removeEmail = (r: Rec, email: string) => guard(r, async () => {
    const out = await removeRecordContactAction(r.website, r.name, "email", email).catch(() => null);
    if (!out?.ok) return setNote(out?.message ?? "Could not remove it.");
    setRemoved((all) => ({ ...all, [idOf(r)]: { emails: [...(all[idOf(r)]?.emails ?? []), email], phones: all[idOf(r)]?.phones ?? [] } }));
    keep(r, out.contact);
  });
  const removePhone = (r: Rec, phone: string) => guard(r, async () => {
    const out = await removeRecordContactAction(r.website, r.name, "phone", phone).catch(() => null);
    if (!out?.ok) return setNote(out?.message ?? "Could not remove it.");
    setRemoved((all) => ({ ...all, [idOf(r)]: { emails: all[idOf(r)]?.emails ?? [], phones: [...(all[idOf(r)]?.phones ?? []), phone] } }));
    keep(r, out.contact);
  });
  const mark = (r: Rec, number: string, answer: string) => guard(r, async () => {
    const out = await markWhatsAppAction(number, answer).catch(() => null);
    if (!out?.ok) return setNote(out?.message ?? "Could not save the mark.");
    setContacts((all) => { const now = all[idOf(r)] ?? { email: r.email, phone: r.phone, phones: r.phones }; return { ...all, [idOf(r)]: { ...now, phones: now.phones.map((p) => (p.number === number ? { ...p, whatsapp: answer as RecPhone["whatsapp"] } : p)) } }; });
  });
  const checkWa = (r: Rec) => guard(r, async () => {
    const out = await checkRecordWhatsAppAction(r.website, r.name).catch(() => null);
    setNote(out?.message ?? "Could not read the website.");
    if (out?.contact && out.contact.phone !== r.phone) keep(r, out.contact);
    else if (out?.contact) setContacts((all) => ({ ...all, [idOf(r)]: out.contact! }));
  });
  const updateList = (r: Rec) => guard(r, async () => {
    const gone = removed[idOf(r)];
    const out = await updateClientFromRecordAction(r.website, r.email, r.phone, gone?.emails ?? [], gone?.phones ?? []).catch(() => null);
    if (out?.ok) { setDirty((all) => all.filter((x) => x !== idOf(r))); setRemoved((all) => { const { [idOf(r)]: _, ...rest } = all; return rest; }); }
    else window.alert(out?.message ?? "Could not update the client.");
  });
  const addToList = (r: Rec) => guard(r, async () => {
    const out = await addLeadsAction([{ name: r.name, website: r.website, phone: r.phone, address: "", email: r.email, socials: r.socials, platform: r.platform, category: r.category, source: "Web" }]).catch(() => null);
    if (out?.ok) { setAdded((all) => [...all, idOf(r)]); setDirty((all) => all.filter((x) => x !== idOf(r))); }
    else window.alert(out?.message ?? "Could not add it.");
  });

  const [find, setFind] = useState("");
  const [bulk, setBulk] = useState(false);
  const [size, setSize] = useState(25);
  const [page, setPage] = useState(0);
  const list = useMemo(() => { const f = find.trim().toLowerCase(); return f ? records.filter((r) => [r.name, r.website, r.email, r.phone, r.category, r.place].join(" ").toLowerCase().includes(f)) : records; }, [find, records]);
  const todo = list.filter((r) => !r.inList && !added.includes(idOf(r)));
  async function addAllToList() {
    if (!todo.length || !confirm(`Add ${todo.length} business${todo.length > 1 ? "es" : ""} to your client list? They are not analyzed.`)) return;
    setBulk(true);
    setNote("");
    let count = 0;
    for (let i = 0; i < todo.length; i += 150) {
      const chunk = todo.slice(i, i + 150);
      const out = await addLeadsAction(chunk.map((r) => ({ name: r.name, website: r.website, phone: r.phone, address: "", email: r.email, socials: r.socials, platform: r.platform, category: r.category, source: "Web" }))).catch(() => null);
      if (out?.ok) { count += chunk.length; setAdded((all) => [...all, ...chunk.map(idOf)]); }
      else setNote(out?.message ?? "Could not add them.");
    }
    setBulk(false);
    if (count) setNote(`${count} added to your client list.`);
  }
  const pages = Math.max(1, Math.ceil(list.length / size));
  const at = Math.min(page, pages - 1);
  const shown = list.slice(at * size, at * size + size);
  const btn = "border border-slate2/50 px-3 py-1.5 text-xs font-semibold text-ink hover:border-brand disabled:opacity-40";

  function exportIt() {
    const sheet = XLSX.utils.aoa_to_sheet([HEAD, ...list.map((r, i) => [i + 1, r.name, r.website, r.email, r.phone, r.category, r.socials.join("\n")])]);
    sheet["!cols"] = HEAD.map((h) => ({ wch: /Website|Email|Business/.test(h) ? 36 : 16 }));
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, "All records");
    XLSX.writeFile(book, `all-records-${new Date().toISOString().slice(0, 10)}.xlsx`);
  }

  if (!start.length) return null;
  return (
    <section className="mb-5 border-t-4 border-brand bg-white px-5 py-4">
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <h2 className="font-display text-lg font-bold uppercase text-ink">All records <span className="text-sm font-normal normal-case">({list.length === records.length ? records.length : `${list.length} of ${records.length}`})</span></h2>
        <NowClock />
        <input type="search" aria-label="Find in all records" placeholder="Find a record" value={find} onChange={(e) => { setFind(e.target.value); setPage(0); }} className="field w-full max-w-xs py-2 sm:ml-auto" />
        {todo.length > 0 && <button type="button" disabled={bulk} className="border border-brand bg-brand px-3 py-1.5 text-xs font-semibold text-white hover:bg-ink disabled:opacity-50" onClick={addAllToList}>{bulk ? "Adding..." : `Add all ${todo.length} to client list`}</button>}
        <button type="button" className="border border-brand px-3 py-1.5 text-xs font-semibold text-brand hover:bg-brand hover:text-white" onClick={exportIt}>Export to Excel</button>
      </div>
      {note && <p role="status" className="mb-3 border-l-4 border-brand bg-mist px-3 py-2 text-xs font-semibold text-ink">{note}</p>}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[900px] text-left text-xs [&_td]:px-2 [&_td]:py-2 [&_td]:align-top [&_th]:px-2 [&_th]:py-1.5 [&_tr]:border-b [&_tr]:border-mist">
          <thead><tr className="font-display uppercase tracking-[0.08em] text-ink">{SHOWN.map((h) => <th key={h}>{h}</th>)}<th className="w-10"><span className="sr-only">Add to client list</span></th></tr></thead>
          <tbody>
            {shown.map((r, i) => {
              const id = idOf(r);
              const wait = busy === id;
              return (
                <tr key={id + i}>
                  <td className="text-slate2">{at * size + i + 1}</td>
                  <td className="max-w-64"><span className="block font-semibold text-ink [overflow-wrap:anywhere]">{r.name}</span>{r.website ? <a href={r.website} target="_blank" rel="noreferrer" className="block break-all text-brand hover:underline">{clean(r.website)}</a> : <span className="text-slate2">No website</span>}{r.send && <SendTimer send={r.send} />}</td>
                  <td className="max-w-56">
                    {r.email ? r.email.split(/[,;]\s*/).filter(Boolean).map((e) => (
                      <div key={e} className="mb-0.5 flex items-center gap-1"><a href={`mailto:${e}`} className="break-all text-ink hover:text-brand hover:underline">{e}</a><Remove label={`Remove ${e}`} busy={wait} onClick={() => removeEmail(r, e)} /></div>
                    )) : "-"}
                    <AddBox r={r} kind="email" onDone={(c) => keep(r, c)} />
                  </td>
                  <td className="max-w-64">
                    {r.phones.length ? r.phones.map((p) => (
                      <div key={p.text} className="mb-1.5">
                        <div className="flex items-center gap-1">
                          <span className="whitespace-nowrap font-medium tabular-nums text-ink">{p.text}</span>
                          {p.number && <a href={`https://web.whatsapp.com/send?phone=${p.number}`} target="_blank" rel="noreferrer" title={`Open +${p.number} in WhatsApp Web`} aria-label={`Open +${p.number} in WhatsApp Web`} className="text-brand hover:text-ink"><SocialIcon name="WhatsApp" /></a>}
                          <Remove label={`Remove ${p.text}`} busy={wait} onClick={() => removePhone(r, p.text)} />
                        </div>
                        {p.number ? (
                          <select aria-label={`Is ${p.text} on WhatsApp?`} value={p.whatsapp === "site" ? "" : p.whatsapp} disabled={wait} onChange={(e) => mark(r, p.number, e.target.value)} className={`mt-0.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${WA_LOOK[p.whatsapp]}`}>
                            <option value="">{p.whatsapp === "site" ? "WhatsApp on their website" : "WhatsApp: not checked"}</option>
                            <option value="yes">On WhatsApp</option>
                            <option value="no">Not on WhatsApp</option>
                          </select>
                        ) : <span className="block text-[10px] text-muted">Add +country code to check WhatsApp</span>}
                      </div>
                    )) : "-"}
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <AddBox r={r} kind="phone" onDone={(c) => keep(r, c)} />
                      {r.website && r.phones.length > 0 && <button type="button" disabled={wait} onClick={() => checkWa(r)} title="Reads the website for a WhatsApp number and marks the numbers it matches." className="mt-1 text-[11px] font-semibold text-slate2 hover:text-brand hover:underline disabled:opacity-50">{wait ? "Checking..." : "Check WhatsApp"}</button>}
                    </div>
                  </td>
                  <td className="min-w-44">{r.socials.length ? <span className="flex flex-wrap gap-2">{r.socials.map((u) => <a key={u} href={u} target="_blank" rel="noreferrer" title={SOCIAL_NAME(u)} aria-label={SOCIAL_NAME(u)} className="text-brand hover:text-ink"><SocialIcon name={SOCIAL_NAME(u)} /></a>)}</span> : <span className="text-slate2">-</span>}
                    <RecordTools website={r.website} name={r.name} ready={r.inList || added.includes(id)} local={local} live={live} brand={brand} reminder={reminder} setup={setup} onNote={setNote} />
                  </td>
                  <td>{(r.inList || added.includes(id))
                    ? (dirty.includes(id)
                      ? <IconButton small label="Update client list" disabled={wait} onClick={() => updateList(r)}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M20 11a8 8 0 0 0-14.9-3M4 5v4h4" /><path d="M4 13a8 8 0 0 0 14.9 3M20 19v-4h-4" /></svg></IconButton>
                      : <span title="Already in your client list" aria-label="Already in your client list" className="inline-flex size-8 items-center justify-center text-emerald-700"><CheckIcon /></span>)
                    : <IconButton small label="Add to client list" disabled={wait} onClick={() => addToList(r)}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 5v14M5 12h14" /></svg></IconButton>}</td>
                </tr>
              );
            })}
            {!shown.length && <tr><td colSpan={7}>Nothing matches.</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
        <button type="button" className={btn} disabled={at === 0} onClick={() => setPage(at - 1)}>Previous</button>
        <span className="font-semibold text-ink">Page {at + 1} of {pages}</span>
        <button type="button" className={btn} disabled={at >= pages - 1} onClick={() => setPage(at + 1)}>Next</button>
        <label className="ml-auto flex items-center gap-2">Rows per page
          <select className="field py-1" value={size} onChange={(e) => { setSize(Number(e.target.value)); setPage(0); }}>{[10, 25, 50, 100].map((n) => <option key={n}>{n}</option>)}</select>
        </label>
      </div>
    </section>
  );
}
