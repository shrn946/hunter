"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useState } from "react";
import { EmailComposer } from "@/components/email-composer";
import { ScheduleForm } from "@/components/schedule-form";
import { When } from "@/components/when";
import { SCHEDULE_LABEL, type Schedule } from "@/lib/schedule";
import { AnalyzeIcon, CheckIcon, ClockIcon, CopyIcon, EyeIcon, LockIcon, MailIcon, OpenIcon, PencilIcon, PhoneIcon, RetryIcon, SocialIcon, SparkIcon, StopIcon, UploadIcon, WriteEmailIcon } from "@/components/icons";
import { small } from "@/components/studio/styles";
import { Refresh, useRun, useSelection } from "@/components/studio/shared";
import type { DemoOptions } from "@/lib/demo-options";
import type { Template } from "@/lib/editor-actions";
import type { Brand } from "@/lib/email-design";
import { splitEmails } from "@/lib/emails";
import type { Reminder } from "@/lib/reminder";
import { SERVICES, type Versions } from "@/lib/services";
import type { Origin } from "@/lib/source-file";
import { setCategoryAction } from "@/lib/category-actions";
import { CATEGORY_NAMES } from "@/lib/site-category";
import { saveAnalyzeSettingsAction } from "@/lib/service-actions";
import { checkWhatsAppAction, savePhonesAction, removeClientContactAction, writeEmailRowsAction, analyzeRowsAction, publishDemoAction, searchLeadsAction, stopRowsAction } from "@/lib/flow-actions";
import { isLandline } from "@/lib/whatsapp";
import { markWhatsAppAction } from "@/lib/whatsapp-actions";
import { DemoPrompt } from "./demo-prompt";
import { IconButton } from "./icon-button";
import { Modal } from "./modal";
import * as XLSX from "xlsx";
import { Dash, EmailCell, PhoneCell, PlatformBadge, SOCIAL_NAME } from "@/components/search/cells";
import { useProspects } from "@/components/search/prospects";
import { Progress } from "./progress";
import { ServiceSelect } from "./service-select";

export type Business = {
  platform: string;
  key: string; phones: { text: string; number: string; whatsapp: "yes" | "no" | "site" | "" }[]; waNumber: string; whatsapp: "yes" | "no" | "site" | ""; lastSent?: string; from: Origin[]; name: string; url: string; email: string; phone: string; socials: { name: string; url: string }[]; demoId: string; unsubscribed: string[]; link: string | null; body: string;
  analysis: string; analysisId: string; findings: string[]; about: { label: string; value: string }[]; step: string; proposal: string; demo: string; demoUrl: string; demoError: string; published: boolean;
  schedule?: Schedule; category: string; hasPage: boolean; details: string; source: string; prompt: string; options: DemoOptions | null; subject: string; text: string; error: string; inFlow: boolean; versions: Versions;
};

const busyWords = ["Queued", "Analyzing", "Writing", "Building"];
type Filter = { label: string; options: [string, string, (r: Business) => boolean][] };
const FILTERS: Filter[] = [
  { label: "Analysis", options: [
    ["yes", "Analyzed", (r) => status(r) === "Analyzed"],
    ["no", "Not analyzed", (r) => status(r) === "Not analyzed"],
    ["working", "In progress", (r) => busyWords.includes(status(r))],
    ["failed", "Failed or stopped", (r) => status(r) === "Failed" || status(r) === "Stopped"],
  ] },
  { label: "Source", options: [
    ["excel", "Excel file", (r) => r.from.includes("excel")],
    ["search", "Search page", (r) => r.from.includes("search")],
  ] },
  { label: "Contact", options: [
    ["email", "Has email", (r) => !!r.email],
    ["no-email", "No email", (r) => !r.email],
    ["phone", "Has phone", (r) => !!r.phone],
    ["social", "Has social links", (r) => r.socials.length > 0],
  ] },
  { label: "WhatsApp", options: [
    ["yes", "On WhatsApp", (r) => r.whatsapp === "yes" || r.whatsapp === "site"],
    ["no", "Not on WhatsApp", (r) => r.whatsapp === "no"],
    ["check", "Still to check", (r) => !r.whatsapp && !!r.waNumber],
    ["mobile", "To check, not a landline", (r) => !r.whatsapp && !!r.waNumber && !isLandline(r.waNumber)],
  ] },
  { label: "Email sent", options: [["yes", "Emailed (remind)", (r) => !!r.lastSent], ["no", "Not emailed yet", (r) => !r.lastSent]] },
  { label: "Website", options: [["yes", "Has website", (r) => !!r.url], ["no", "No website", (r) => !r.url]] },
  { label: "Demo", options: [["yes", "Demo ready", (r) => r.hasPage], ["published", "Published", (r) => r.published], ["no", "No demo", (r) => !r.hasPage]] },
];

/** Rows that pass every chosen filter. `skip` leaves one out, for counting what its choices would give. */
const passing = (rows: Business[], chosen: Record<string, string>, skip?: string) =>
  rows.filter((r) => FILTERS.every((f) => f.label === skip || (f.options.find(([value]) => value === chosen[f.label])?.[2](r) ?? true)));

const NONE = "Not categorized yet";
const shown = (url: string) => url.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "");

/** One word for where a row stands. */
const status = (r: Business) =>
  r.analysis === "Queued" || r.analysis === "Analyzing" || r.analysis === "Failed" || r.analysis === "Stopped" ? r.analysis
    : r.proposal === "Queued" || r.proposal === "Writing" || r.proposal === "Failed" || r.proposal === "Stopped" ? r.proposal
      : r.analysis === "Completed" ? "Analyzed" : "Not analyzed";

const XIcon = () => <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6L6 18" /></svg>;

const BADGE: Record<string, string> = {
  green: "border-emerald-600 bg-emerald-50 text-emerald-800", red: "border-red-600 bg-red-50 text-red-700",
  amber: "border-amber-600 bg-amber-50 text-amber-800", brand: "border-brand bg-brand/10 text-brand",
  blue: "border-sky-600 bg-sky-50 text-sky-800", grey: "border-slate2/50 bg-mist text-muted",
};
const STATE_BADGE: Record<string, keyof typeof BADGE> = { Analyzed: "green", Failed: "red", Stopped: "amber", "Not analyzed": "grey", "No website": "amber", Ready: "brand", Published: "green" };
function Badge({ tone, title, children }: { tone?: string; title?: string; children: React.ReactNode }) {
  return <span title={title} className={`inline-flex items-center gap-1 whitespace-nowrap border px-1.5 py-0.5 text-[11px] font-semibold leading-4 ${BADGE[tone ?? "brand"]}`}>{children}</span>;
}

const PAGE_SIZES = [10, 25, 50, 100];

/** `live`: the address of the live site, the only place email is sent from. */
export function Board({ models, services, emailModel, keySource, initialFind = "", rows, skills, templates, live, reminder, brand, workerOn, local }: { models: Record<string, string>; services: string[]; emailModel: string; keySource: string; initialFind?: string; local: boolean; workerOn: boolean; brand: Brand; reminder: Reminder; rows: Business[]; skills: string[]; templates: Template[]; live: string }) {
  const { run, pending, notice } = useRun();
  const router = useRouter();
  const [find, setFind] = useState(initialFind);
  const [chosen, setChosen] = useState<Record<string, string>>({});
  const found = find ? rows.filter((r) => `${r.name} ${r.url} ${r.email}`.toLowerCase().includes(find.toLowerCase())) : rows;
  const [cats, setCats] = useState<string[]>([]);
  const inCats = (r: Business) => !cats.length || cats.includes(r.category || NONE);
  const list = passing(found, chosen).filter(inCats);
  const filtered = !!find || cats.length > 0 || Object.values(chosen).some(Boolean);
  // Counts for each category among the rows the other filters let through.
  const catCounts = new Map<string, number>();
  for (const r of passing(found, chosen)) catCounts.set(r.category || NONE, (catCounts.get(r.category || NONE) ?? 0) + 1);
  const catNames = [...catCounts.keys()].sort((a, b) => (a === NONE ? 1 : b === NONE ? -1 : a.localeCompare(b)));
  const ready = rows.filter((r) => r.url);
  const [size, setSize] = useState(25);
  const [at, setAt] = useState(0);
  const pages = Math.max(1, Math.ceil(list.length / size));
  const page = Math.min(at, pages - 1);
  const shownRows = list.slice(page * size, (page + 1) * size);
  const keys = (of: Business[]) => of.filter((r) => r.url).map((r) => r.key);
  // Only rows that pass the filters can be selected, so a filter never leaves hidden ones ticked for analysis.
  const pick = useSelection(keys(list), keys(shownRows));
  const [open, setOpen] = useState("");
  const [building, setBuilding] = useState("");
  const [mailing, setMailing] = useState("");
  const [timing, setTiming] = useState("");
  const [copied, setCopied] = useState("");
  // The businesses whose analysis popup is open.
  const [watching, setWatching] = useState<string[]>([]);
  const watched = rows.filter((r) => watching.includes(r.key));
  const [request, setRequest] = useState<{ keys: string[]; after?: () => void }>();
  const [draft, setDraft] = useState(true);
  const [phoneEdit, setPhoneEdit] = useState("");
  const [phoneText, setPhoneText] = useState("");
  const [picked, setPicked] = useState(services);
  function analyze(keys: string[], after?: () => void) {
    setDraft(!!keySource);
    setRequest({ keys, after });
  }
  const busy = rows.some((r) => [r.analysis, r.proposal, r.demo].some((s) => busyWords.includes(s)));
  const current = rows.find((r) => r.key === building);
  const writing = rows.find((r) => r.key === mailing);
  const scheduling = rows.find((r) => r.key === timing);
  const recipient = (r: Business) => ({ website: r.url, id: r.demoId, business: r.name, email: r.email, built: r.hasPage, link: r.link, lastSent: r.lastSent, unsubscribed: r.unsubscribed });
  const written = (r: Business) => (r.body ? { subject: r.subject, body: r.body } : undefined);

  const working = ready.filter((r) => [r.analysis, r.proposal, r.demo].some((s) => busyWords.includes(s)));

  /** The table as filtered, as an Excel file. */
  function exportExcel() {
    const head = ["Business", "Website", "Email", "Phone", "Category", "Platform", "Social links"];
    const body = [
      ...list.map((r) => [r.name, r.url, r.email, r.phone, r.category, r.platform, r.socials.map((x) => x.url).join("\n")]),
    ];
    const sheet = XLSX.utils.aoa_to_sheet([head, ...body]);
    sheet["!cols"] = head.map((h) => ({ wch: /Website|Email|Social|Business/.test(h) ? 36 : 18 }));
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, "Businesses");
    XLSX.writeFile(book, `businesses-${new Date().toISOString().slice(0, 10)}.xlsx`);
  }

  async function copy(id: string, value: string) {
    await navigator.clipboard.writeText(value);
    setCopied(id);
    setTimeout(() => setCopied((now) => (now === id ? "" : now)), 2000);
  }
  const copier = (id: string, what: string, value: string) => (
    <IconButton small align="left" label={copied === id ? "Copied" : `Copy ${what}`} onClick={() => copy(id, value)}>{copied === id ? <CheckIcon /> : <CopyIcon />}</IconButton>
  );
  const emailLink = (r: Business) => (live && r.demoId ? `${live}/leads?q=${encodeURIComponent(r.name)}&write=${r.demoId}` : undefined);

  return (
    <>
      <Refresh active={busy} />
      {notice}
      <div className="md:sticky top-0 z-10 mb-3 flex flex-wrap items-center gap-x-4 gap-y-3 border-t-4 border-accent bg-white px-4 py-3">
        {local && <button className="btn" disabled={pending} onClick={() => run(() => searchLeadsAction())}>Search New Leads</button>}
        {(
          <button className={small} disabled={pending || !pick.selected.length} onClick={() => analyze(pick.selected, pick.clear)}>
            {`Analyze ${pick.selected.length || ""} selected`}
          </button>
        )}
        {working.length > 0 && <button className={small} disabled={pending} onClick={() => run(() => stopRowsAction(working.slice(0, 100).map((r) => r.key)))}>Stop all ({working.length})</button>}
        <span className="text-sm font-semibold text-ink">{list.length === rows.length ? `${rows.length} records` : `${list.length} of ${rows.length} records`}</span>
        <input type="search" aria-label="Find a business" placeholder="Find a business" value={find} onChange={(e) => { setFind(e.target.value); setAt(0); }} className="field w-full py-2 sm:ml-auto sm:max-w-72" />
      </div>
      <div role="group" aria-label="Filters" className="mb-3 flex flex-wrap items-end gap-3 bg-white px-4 py-3">
        {FILTERS.map((f) => {
          const others = passing(found, chosen, f.label);
          return (
            <label key={f.label} className="w-full text-sm font-semibold text-ink sm:w-auto">
              <span className="mb-1 block">{f.label}</span>
              <select value={chosen[f.label] ?? ""} onChange={(e) => { setChosen({ ...chosen, [f.label]: e.target.value }); setAt(0); }} className={`field w-full py-2 sm:w-52 ${chosen[f.label] ? "border-brand" : ""}`}>
                <option value="">All ({others.length})</option>
                {f.options.map(([value, label, test]) => <option key={value} value={value}>{label} ({others.filter(test).length})</option>)}
              </select>
            </label>
          );
        })}
        <div className="w-full text-sm font-semibold text-ink sm:w-auto">
          <span className="mb-1 block">Category</span>
          <details className="relative">
            <summary className={`field w-full cursor-pointer list-none truncate py-2 sm:w-56 ${cats.length ? "border-brand" : ""}`}>{cats.length === 0 ? `All (${[...catCounts.values()].reduce((a, b) => a + b, 0)})` : cats.length === 1 ? cats[0] : `${cats.length} categories`}</summary>
            <fieldset className="absolute z-10 mt-1 grid max-h-72 w-72 gap-1 overflow-y-auto border border-mist bg-white p-2 font-normal shadow-lg">
              <legend className="sr-only">Categories</legend>
              {catNames.length === 0 && <span className="text-slate2">Analyze a website to get its category.</span>}
              {catNames.map((name) => (
                <label key={name} className="flex items-center gap-2 py-0.5">
                  <input type="checkbox" checked={cats.includes(name)} onChange={(e) => { setCats(e.target.checked ? [...cats, name] : cats.filter((c) => c !== name)); setAt(0); }} />
                  {name} ({catCounts.get(name)})
                </label>
              ))}
              {cats.length > 0 && <button type="button" className="mt-1 text-left text-xs underline" onClick={() => { setCats([]); setAt(0); }}>Clear categories</button>}
            </fieldset>
          </details>
        </div>
        {filtered && <button type="button" className={small} onClick={() => { setChosen({}); setCats([]); setFind(""); setAt(0); }}>Clear filters</button>}
        <button type="button" className={small} onClick={exportExcel} title="Downloads the table as shown, with the filters, as an Excel file.">Export to Excel</button>
      </div>
      <div className="overflow-x-auto border-t-4 border-brand bg-white shadow-sm">
        <table className="w-full min-w-[980px] text-left text-xs [&_tbody_tr]:border-b [&_tbody_tr]:border-mist [&_tbody_tr:hover]:bg-mist/40 [&_td]:px-3 [&_td]:py-3 [&_td]:align-top [&_th]:px-3 [&_th]:py-2.5">
          <thead>
            <tr className="border-b border-mist bg-mist/70 font-display text-[11px] uppercase tracking-[0.12em] text-ink">
              <th className="w-8">{pick.all}</th><th className="w-10">#</th><th className="min-w-72">Business</th><th>Website</th><th>Email</th><th className="min-w-56">Phone</th><th>Social</th>
            </tr>
          </thead>
          <tbody>
            {shownRows.map((r, index) => {
              const state = status(r);
              const active = [r.analysis, r.proposal, r.demo].some((s) => busyWords.includes(s));
              return (
                <Fragment key={r.key}>
                  <tr className={r.analysis === "Completed" ? "bg-emerald-50/70 hover:!bg-emerald-100/60" : ""}>
                    <td>{r.url ? pick.box(r.key, r.name) : null}</td>
                    <td className="text-[11px] tabular-nums text-slate2">{page * size + index + 1}</td>
                    <td className="max-w-80">
                      <span className="block text-sm font-semibold leading-snug text-ink [overflow-wrap:anywhere]">{r.name}</span>
                      <span className="mt-1.5 flex flex-wrap gap-1">
                        {r.url
                          ? <Badge tone={STATE_BADGE[state]} title={state === "Analyzing" ? r.step : undefined}>{state === "Analyzed" && <CheckIcon />}{state}</Badge>
                          : <Badge tone="amber">No website</Badge>}
                        {r.analysis === "Completed" && r.text && <Badge tone="green"><CheckIcon />Ready for email</Badge>}
                        {r.demo !== "-" && <Badge tone={STATE_BADGE[r.demo === "Ready" && r.published ? "Published" : r.demo]}>Demo {r.demo === "Ready" ? (r.published ? "published" : "ready") : r.demo.toLowerCase()}</Badge>}
                        {r.lastSent && <Badge tone="blue">Emailed {r.lastSent}</Badge>}
                        {r.schedule && <Badge tone={r.schedule.status === "FAILED" ? "red" : "blue"}>{SCHEDULE_LABEL[r.schedule.status]} <When iso={r.schedule.at} /></Badge>}
                        {r.unsubscribed.length > 0 && <Badge tone="red" title={r.unsubscribed.join(", ")}>Unsubscribed</Badge>}
                        {r.from.map((o) => <Badge key={o} tone="grey">{o === "search" ? "Search" : "Excel"}</Badge>)}
                      </span>
                      {r.analysis === "Completed" && (
                        <p className="mt-1.5 text-[11px] leading-4 text-slate2" title="The services the email was written for">
                          <span className="font-semibold text-ink">Email for:</span> {Object.keys(r.versions).length ? Object.keys(r.versions).map((id) => SERVICES[id] ?? id).join(", ") : r.text ? "General email" : "Not written yet"}
                        </p>
                      )}
                      <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-mist pt-2">
                        {r.url && (
                          <>
                            {active
                              ? <IconButton label="Stop" disabled={pending} onClick={() => run(() => stopRowsAction([r.key]))}><StopIcon /></IconButton>
                              : <>
                                <IconButton label={r.analysis === "Completed" ? "Analyze again" : "Analyze website"} disabled={pending} onClick={() => analyze([r.key])}><AnalyzeIcon /></IconButton>
                              </>}
                            {local
                              ? <IconButton highlight={!r.hasPage} label={r.hasPage ? "Edit demo" : "Generate demo"} onClick={() => setBuilding(r.key)}>{r.hasPage ? <PencilIcon /> : <SparkIcon />}</IconButton>
                              : <IconButton label="Demo: Local Machine Required" disabled><LockIcon /></IconButton>}
                            {(r.text || r.findings.length > 0 || r.about.length > 0) && <IconButton label="View results" onClick={() => setOpen(r.key)}><EyeIcon /></IconButton>}
                            {r.demoUrl && <IconButton label="Open demo" href={r.demoUrl}><OpenIcon /></IconButton>}
                            {local && r.hasPage && !r.published && r.demo === "Ready" && <IconButton label="Publish demo" disabled={pending} onClick={() => confirm(`Put the demo for ${r.name} on the public website?`) && run(() => publishDemoAction(r.key))}><UploadIcon /></IconButton>}
                          </>
                        )}
                        <IconButton label={r.demoId ? "Email" : "Email: press Search New Leads first"} disabled={!r.demoId} onClick={() => setMailing(r.key)}><MailIcon /></IconButton>
                        <IconButton label="Schedule email" disabled={!r.demoId} onClick={() => setTiming(r.key)}><ClockIcon /></IconButton>
                      </div>
                      {(r.inFlow || busyWords.includes(state)) && <button type="button" onClick={() => setWatching([r.key])} className="mt-1 block text-left text-xs font-semibold text-brand underline">{state === "Analyzing" && r.step ? r.step : "See progress"}</button>}
                      {r.error && <span className="mt-1 block text-xs text-red-700">{r.error}</span>}
                    </td>
                    <td className="max-w-48 text-xs">{r.url ? <a href={r.url} target="_blank" rel="noreferrer" title={r.url} className="block truncate font-medium text-brand hover:underline">{shown(r.url)}</a> : <span className="text-slate2">-</span>}</td>
                    <td className="max-w-64">
                      {splitEmails(r.email).map((email) => (
                        <div key={email} className="mb-1 flex items-center gap-1 last:mb-0">
                          <a href={`mailto:${email}`} className="break-all text-ink hover:text-brand hover:underline">{email}</a>
                          {copier(`${r.key} ${email}`, "email", email)}
                          <IconButton small align="left" label={`Remove ${email}`} disabled={pending} onClick={() => confirm(`Remove ${email} from ${r.name}?`) && run(() => removeClientContactAction(r.key, "email", email))}><XIcon /></IconButton>
                        </div>
                      ))}
                      {!r.email && <span className="text-slate2">-</span>}
                    </td>
                    <td className="max-w-72">
                      {r.phones.map((p) => (
                        <div key={p.text} className="mb-2">
                          <div className="flex items-center gap-1">
                            <span className="whitespace-nowrap font-medium tabular-nums text-ink">{p.text}</span>
                            {copier(`${r.key} ${p.text}`, "phone number", p.text)}
                            <IconButton small align="left" label={`Remove ${p.text}`} disabled={pending} onClick={() => confirm(`Remove ${p.text} from ${r.name}?`) && run(() => removeClientContactAction(r.key, "phone", p.text))}><XIcon /></IconButton>
                            {p.number && <IconButton small align="left" href={`https://web.whatsapp.com/send?phone=${p.number}`} label={`Open +${p.number} in WhatsApp Web`}><SocialIcon name="WhatsApp" /></IconButton>}
                          </div>
                          {p.number ? (
                            <div className="mt-0.5 flex flex-wrap items-center gap-1">
                              <select aria-label={`Is ${p.text} on WhatsApp?`} value={p.whatsapp === "site" ? "" : p.whatsapp} disabled={pending} onChange={(e) => run(() => markWhatsAppAction(p.number, e.target.value))}
                                className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${BADGE[p.whatsapp === "yes" || p.whatsapp === "site" ? "green" : p.whatsapp === "no" ? "red" : "grey"]}`}>
                                <option value="">{p.whatsapp === "site" ? "WhatsApp link on their website" : "WhatsApp: not checked"}</option>
                                <option value="yes">On WhatsApp</option>
                                <option value="no">Not on WhatsApp</option>
                              </select>
                              {isLandline(p.number) && !p.whatsapp && <span className="text-[11px] text-muted">landline</span>}
                            </div>
                          ) : <p className="mt-0.5 text-[10px] text-muted">Add +country code to check WhatsApp</p>}
                        </div>
                      ))}
                      {phoneEdit === r.key ? (
                        <form className="mb-1 grid gap-1" onSubmit={(e) => { e.preventDefault(); run(() => savePhonesAction(r.key, phoneText), () => setPhoneEdit("")); }}>
                          <input autoFocus aria-label={`Phone numbers of ${r.name}`} value={phoneText} onChange={(e) => setPhoneText(e.target.value)} placeholder="+61 3 9000 0000, +61 400 000 000" className="field w-full py-1 text-xs" />
                          <span className="flex gap-2"><button className="border border-brand px-2 py-0.5 text-[11px] font-semibold text-brand hover:bg-brand hover:text-white disabled:opacity-50" disabled={pending}>Save numbers</button><button type="button" className="text-[11px] underline" onClick={() => setPhoneEdit("")}>Cancel</button></span>
                          <span className="text-[11px] text-muted">Separate several numbers with commas. Start with + and the country code to check WhatsApp.</span>
                        </form>
                      ) : (
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold">
                          <button type="button" className="text-brand hover:underline" onClick={() => { setPhoneEdit(r.key); setPhoneText(r.phones.length ? r.phones.map((p) => p.text).join(", ") + ", " : ""); }}>{r.phones.length ? "+ Add or edit phone" : "+ Add phone"}</button>
                          {r.phones.length > 0 && r.url && <button type="button" className="text-slate2 hover:text-brand hover:underline disabled:opacity-50" disabled={pending} title="Reads the website again for a WhatsApp number and marks the numbers it matches." onClick={() => run(() => checkWhatsAppAction(r.key))}>Check WhatsApp</button>}
                        </div>
                      )}
                    </td>
                    <td className="max-w-40">
                      {r.socials.some((s) => s.name !== "WhatsApp") && (
                        <div className="flex max-w-36 flex-wrap gap-0.5">
                          {r.socials.filter((s, i, all) => s.name !== "WhatsApp" && all.findIndex((x) => x.name === s.name) === i).map((s) => <IconButton key={s.url} small align="left" href={s.url} label={`${s.name}: ${shown(s.url)}`}><SocialIcon name={s.name} /></IconButton>)}
                        </div>
                      )}
                      {!r.socials.some((s) => s.name !== "WhatsApp") && <span className="text-slate2">-</span>}
                    </td>
                  </tr>
                </Fragment>
              );
            })}
            {!list.length && <tr><td colSpan={7} className="text-slate2">No business matches these filters.</td></tr>}
          </tbody>
        </table>
      </div>
      {list.length > 0 && (
        <nav aria-label="Pages" className="flex flex-wrap items-center gap-3 bg-white px-4 py-3 text-sm">
          <span className="font-semibold text-ink">{page * size + 1} to {page * size + shownRows.length} of {list.length}</span>
          <label className="flex items-center gap-2">Rows per page
            <select value={size} onChange={(e) => { setSize(Number(e.target.value)); setAt(0); }} className="field w-24 py-1.5">{PAGE_SIZES.map((n) => <option key={n}>{n}</option>)}</select>
          </label>
          <div className="ml-auto flex flex-wrap items-center gap-1">
            <button type="button" className={`${small} disabled:opacity-40`} disabled={page === 0} onClick={() => setAt(page - 1)}>Previous</button>
            {/* The first, the last and the two beside this one; a gap for the rest. */}
            {[...new Set([0, page - 1, page, page + 1, pages - 1])].filter((n) => n >= 0 && n < pages).map((n, i, all) => (
              <Fragment key={n}>
                {i > 0 && n - all[i - 1] > 1 && <span className="px-1 text-slate2">...</span>}
                <button type="button" aria-label={`Page ${n + 1}`} aria-current={n === page ? "page" : undefined} onClick={() => setAt(n)} className={`min-w-8 border px-2 py-1 text-xs font-semibold ${n === page ? "border-brand bg-brand text-white" : "border-slate2/50 text-ink hover:border-brand"}`}>{n + 1}</button>
              </Fragment>
            ))}
            <button type="button" className={`${small} disabled:opacity-40`} disabled={page >= pages - 1} onClick={() => setAt(page + 1)}>Next</button>
          </div>
        </nav>
      )}
      {request && (
        <Modal light title="Analyze websites" onClose={() => setRequest(undefined)}>
          <p className="mb-4 break-words font-semibold text-ink">{request.keys.length === 1 ? rows.find((r) => r.key === request.keys[0])?.name : request.keys.length + " websites selected"}</p>
          <label className="flex items-start gap-3 border border-mist p-3 text-sm">
            <input type="checkbox" className="mt-1" checked={draft && !!keySource} disabled={!keySource || pending} onChange={(e) => setDraft(e.target.checked)} />
            <span>
              <strong className="block text-ink">Write the emails with the Claude API</strong>
              {keySource ? <>After the analysis, Claude writes a separate email for each service you tick, and a general one. They appear in the email popup. API usage is billed to your account. Nothing is sent.</> : "No Claude API key yet, so only the website will be analyzed. Add a key in Settings to draft the email too."}
            </span>
          </label>
          {draft && keySource && (
            <p className="mt-3 text-sm">Model for the emails: <strong className="text-ink">{models[emailModel] ?? emailModel}</strong>. <Link href="/settings" className="text-brand underline">Change it in Settings</Link>.</p>
          )}
          <ServiceSelect chosen={picked} onChange={setPicked} />
          <p className="my-4 text-sm">{keySource && (keySource === "saved in Settings" ? "Claude key saved in shared settings. " : "Claude key " + keySource + ". ")}<Link href="/settings" className="text-brand underline">Claude settings</Link></p>
          <div className="flex flex-wrap items-center gap-3">
          <button type="button" className="border border-slate2/50 px-4 py-2 text-sm font-semibold text-ink hover:border-brand disabled:opacity-50" disabled={pending || !keySource} title="Keep the services for next time."
            onClick={() => run(() => saveAnalyzeSettingsAction(emailModel, picked))}>Save settings</button>
          <button className="btn" disabled={pending || (draft && !keySource)} onClick={() => {
            setRequest(undefined);
            run(async () => {
              if (draft && keySource) await saveAnalyzeSettingsAction(emailModel, picked);
              return analyzeRowsAction(request.keys, draft ? "api" : "skip");
            }, () => {
              setWatching(request.keys);
              request.after?.();
            });
          }}>Analyze</button>
          </div>
          {notice}
        </Modal>
      )}
      {(() => {
        const o = rows.find((x) => x.key === open);
        return o ? (
          <Modal light title={`Results for ${o.name}`} onClose={() => setOpen("")}>
                        <div className="grid gap-4">
                          <div className="border border-slate2/30 bg-white p-4">
                            <p className="mb-2 font-semibold text-ink">Problems found</p>
                            {o.findings.length ? <ul className="list-disc space-y-1 pl-5">{o.findings.map((f) => <li key={f}>{f}</li>)}</ul> : <p>Nothing recorded.</p>}
                            {o.analysisId && <Link href={`/analysis/${o.analysisId}`} className="mt-3 inline-block text-sm font-semibold text-brand underline">Full analysis</Link>}
                          </div>
                          {o.about.length > 0 && (
                            <dl className="border border-slate2/30 bg-white p-4">
                              {o.about.map((a) => (
                                <Fragment key={a.label}>
                                  <dt className="font-semibold text-ink">{a.label}</dt>
                                  <dd className="mb-2 break-words">{a.value}</dd>
                                </Fragment>
                              ))}
                            </dl>
                          )}
                          {o.text && (
                            <div className="border border-slate2/30 bg-white p-4">
                              <p className="mb-3"><span className="font-semibold text-ink">Subject:</span> {o.subject}</p>
                              {o.hasPage && !o.published && <p className="mb-3 border-l-4 border-amber-700 pl-3 text-amber-700">The demo is not published, so this text has no link to it. Press Publish first.</p>}
                              <pre className="whitespace-pre-wrap break-words font-sans text-sm">{o.text}</pre>
                              <div className="mt-4 flex flex-wrap items-center gap-4">
                                <button className="btn" onClick={() => copy(o.key, `Subject: ${o.subject}\n\n${o.text}`)}>{copied === o.key ? "Copied" : "Copy proposal"}</button>
                                <button type="button" className={small} onClick={() => { setOpen(""); setMailing(o.key); }}>Email</button>
                              </div>
                            </div>
                          )}
                        </div>
          </Modal>
        ) : null;
      })()}
      {watched.length > 0 && <Progress draft={draft} rows={watched} starting={pending} workerOn={workerOn} onClose={() => setWatching([])} />}
      {current && (
        <Modal title={`Demo for ${current.name}`} onClose={() => { setBuilding(""); router.refresh(); }}>
          <DemoPrompt key={current.key} row={current} skills={skills} templates={templates} />
        </Modal>
      )}
      {writing && (
        <Modal title={`Email ${writing.name}`} onClose={() => setMailing("")}>
          <EmailComposer brand={brand} reminder={reminder} key={writing.key} popup versions={writing.versions} sendOn={local ? emailLink(writing) ?? "" : undefined} close={() => setMailing("")} written={written(writing)} row={recipient(writing)} />
        </Modal>
      )}
      {scheduling && <ScheduleForm key={scheduling.key} row={recipient(scheduling)} schedule={scheduling.schedule} written={written(scheduling)} versions={scheduling.versions} reminder={reminder} close={() => setTiming("")} />}
    </>
  );
}
