"use client";

import Link from "next/link";
import { Fragment, useState } from "react";
import { EmailComposer } from "@/components/email-composer";
import { AnalyzeIcon, CheckIcon, CopyIcon, EyeIcon, MailIcon, OpenIcon, PencilIcon, PhoneIcon, RetryIcon, SocialIcon, SparkIcon, StopIcon, UploadIcon } from "@/components/icons";
import { small } from "@/components/studio/styles";
import { Refresh, useRun, useSelection } from "@/components/studio/shared";
import type { DemoOptions } from "@/lib/demo-options";
import type { Template } from "@/lib/editor-actions";
import type { Brand } from "@/lib/email-design";
import { splitEmails } from "@/lib/emails";
import type { Reminder } from "@/lib/reminder";
import type { Versions } from "@/lib/services";
import type { Origin } from "@/lib/source-file";
import { analyzeRowsAction, publishDemoAction, searchLeadsAction, stopRowsAction } from "@/lib/flow-actions";
import { isLandline } from "@/lib/whatsapp";
import { markWhatsAppAction } from "@/lib/whatsapp-actions";
import { DemoPrompt } from "./demo-prompt";
import { IconButton } from "./icon-button";
import { Modal } from "./modal";
import { Progress } from "./progress";

export type Business = {
  key: string; waNumber: string; whatsapp: "yes" | "no" | "site" | ""; lastSent?: string; from: Origin[]; name: string; url: string; email: string; phone: string; socials: { name: string; url: string }[]; demoId: string; unsubscribed: string[]; link: string | null; body: string;
  analysis: string; analysisId: string; findings: string[]; about: { label: string; value: string }[]; step: string; proposal: string; demo: string; demoUrl: string; demoError: string; published: boolean;
  hasPage: boolean; prompt: string; options: DemoOptions | null; subject: string; text: string; error: string; inFlow: boolean; versions: Versions;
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

const shown = (url: string) => url.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "");

/** One word for where a row stands. */
const status = (r: Business) =>
  r.analysis === "Queued" || r.analysis === "Analyzing" || r.analysis === "Failed" || r.analysis === "Stopped" ? r.analysis
    : r.proposal === "Queued" || r.proposal === "Writing" || r.proposal === "Failed" || r.proposal === "Stopped" ? r.proposal
      : r.analysis === "Completed" ? "Analyzed" : "Not analyzed";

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
export function Board({ rows, skills, templates, live, reminder, brand, workerOn }: { workerOn: boolean; brand: Brand; reminder: Reminder; rows: Business[]; skills: string[]; templates: Template[]; live: string }) {
  const { run, pending, notice } = useRun();
  const [find, setFind] = useState("");
  const [chosen, setChosen] = useState<Record<string, string>>({});
  const found = find ? rows.filter((r) => `${r.name} ${r.url} ${r.email}`.toLowerCase().includes(find.toLowerCase())) : rows;
  const list = passing(found, chosen);
  const filtered = !!find || Object.values(chosen).some(Boolean);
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
  const [copied, setCopied] = useState("");
  // The businesses whose analysis popup is open.
  const [watching, setWatching] = useState<string[]>([]);
  const watched = rows.filter((r) => watching.includes(r.key));
  /** Starts the analysis and shows its progress straight away. */
  function analyze(keys: string[], after?: () => void) {
    setWatching(keys);
    run(() => analyzeRowsAction(keys), after);
  }
  const busy = rows.some((r) => [r.analysis, r.proposal, r.demo].some((s) => busyWords.includes(s)));
  const current = rows.find((r) => r.key === building);
  const writing = rows.find((r) => r.key === mailing);

  const working = ready.filter((r) => [r.analysis, r.proposal, r.demo].some((s) => busyWords.includes(s)));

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
      <div className="sticky top-0 z-10 mb-3 flex flex-wrap items-center gap-4 border-t-4 border-accent bg-white px-4 py-3">
        <button className="btn" disabled={pending} onClick={() => run(() => searchLeadsAction())}>Search New Leads</button>
        <button className={small} disabled={pending || !pick.selected.length} onClick={() => analyze(pick.selected, pick.clear)}>
          {`Analyze ${pick.selected.length || ""} selected`}
        </button>
        {working.length > 0 && <button className={small} disabled={pending} onClick={() => run(() => stopRowsAction(working.slice(0, 100).map((r) => r.key)))}>Stop all ({working.length})</button>}
        <span className="text-sm font-semibold text-ink">{list.length === rows.length ? `${rows.length} records` : `${list.length} of ${rows.length} records`}</span>
        <input type="search" aria-label="Find a business" placeholder="Find a business" value={find} onChange={(e) => { setFind(e.target.value); setAt(0); }} className="field ml-auto max-w-72 py-2" />
      </div>
      <div role="group" aria-label="Filters" className="mb-3 flex flex-wrap items-end gap-3 bg-white px-4 py-3">
        {FILTERS.map((f) => {
          const others = passing(found, chosen, f.label);
          return (
            <label key={f.label} className="text-sm font-semibold text-ink">
              <span className="mb-1 block">{f.label}</span>
              <select value={chosen[f.label] ?? ""} onChange={(e) => { setChosen({ ...chosen, [f.label]: e.target.value }); setAt(0); }} className={`field w-52 py-2 ${chosen[f.label] ? "border-brand" : ""}`}>
                <option value="">All ({others.length})</option>
                {f.options.map(([value, label, test]) => <option key={value} value={value}>{label} ({others.filter(test).length})</option>)}
              </select>
            </label>
          );
        })}
        {filtered && <button type="button" className={small} onClick={() => { setChosen({}); setFind(""); setAt(0); }}>Clear filters</button>}
      </div>
      <div className="overflow-x-auto border-t-4 border-brand bg-white">
        <table className="w-full min-w-[760px] text-left text-sm [&_td]:px-3 [&_td]:py-3 [&_td]:align-top [&_th]:px-3 [&_th]:py-3 [&_tr]:border-b [&_tr]:border-mist">
          <thead>
            <tr className="font-display uppercase tracking-[0.1em] text-ink">
              <th className="w-8">{pick.all}</th><th className="w-10">#</th><th>Business</th><th>Contact</th><th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {shownRows.map((r, index) => {
              const state = status(r);
              const active = [r.analysis, r.proposal, r.demo].some((s) => busyWords.includes(s));
              return (
                <Fragment key={r.key}>
                  <tr className={open === r.key ? "bg-mist" : ""}>
                    <td>{r.url ? pick.box(r.key, r.name) : null}</td>
                    <td className="text-slate2">{page * size + index + 1}</td>
                    <td className="max-w-72">
                      <span className="font-semibold text-ink">{r.name}</span>
                      {r.url ? <a href={r.url} target="_blank" rel="noreferrer" title={r.url} className="block truncate text-xs underline">{shown(r.url)}</a> : null}
                      <span className="mt-1.5 flex flex-wrap gap-1">
                        {r.url
                          ? <Badge tone={STATE_BADGE[state]} title={state === "Analyzing" ? r.step : undefined}>{state === "Analyzed" && <CheckIcon />}{state}</Badge>
                          : <Badge tone="amber">No website</Badge>}
                        {r.demo !== "-" && <Badge tone={STATE_BADGE[r.demo === "Ready" && r.published ? "Published" : r.demo]}>Demo {r.demo === "Ready" ? (r.published ? "published" : "ready") : r.demo.toLowerCase()}</Badge>}
                        {r.lastSent && <Badge tone="blue">Emailed {r.lastSent}</Badge>}
                        {r.unsubscribed.length > 0 && <Badge tone="red" title={r.unsubscribed.join(", ")}>Unsubscribed</Badge>}
                        {r.from.map((o) => <Badge key={o} tone="grey">{o === "search" ? "Search" : "Excel"}</Badge>)}
                      </span>
                      {(r.inFlow || busyWords.includes(state)) && <button type="button" onClick={() => setWatching([r.key])} className="mt-1 block text-left text-xs font-semibold text-brand underline">{state === "Analyzing" && r.step ? r.step : "See progress"}</button>}
                      {r.error && <span className="mt-1 block text-xs text-red-700">{r.error}</span>}
                    </td>
                    <td className="max-w-80">
                      {splitEmails(r.email).map((email) => (
                        <div key={email} className="flex items-center gap-1">
                          <span className="text-slate2"><MailIcon /></span>
                          <span className="break-all">{email}</span>
                          {copier(`${r.key} ${email}`, "email", email)}
                        </div>
                      ))}
                      {r.phone && (
                        <div className="flex items-center gap-1">
                          <span className="px-px text-slate2"><PhoneIcon /></span>
                          <span>{r.phone}</span>
                          {copier(`${r.key} phone`, "phone number", r.phone)}
                          {r.waNumber && <IconButton small align="left" href={`https://web.whatsapp.com/send?phone=${r.waNumber}`} label={`Check +${r.waNumber} on WhatsApp`}><SocialIcon name="WhatsApp" /></IconButton>}
                        </div>
                      )}
                      {r.waNumber && (
                        <div className="mt-1 flex flex-wrap items-center gap-1">
                          <select aria-label={`Is ${r.name} on WhatsApp?`} value={r.whatsapp === "site" ? "" : r.whatsapp} disabled={pending} onChange={(e) => run(() => markWhatsAppAction(r.waNumber, e.target.value))}
                            className={`border px-1 py-0.5 text-[11px] font-semibold ${BADGE[r.whatsapp === "yes" || r.whatsapp === "site" ? "green" : r.whatsapp === "no" ? "red" : "grey"]}`}>
                            <option value="">{r.whatsapp === "site" ? "WhatsApp link on their website" : "WhatsApp: not checked"}</option>
                            <option value="yes">On WhatsApp</option>
                            <option value="no">Not on WhatsApp</option>
                          </select>
                          {isLandline(r.waNumber) && !r.whatsapp && <span className="text-[11px] text-muted">landline</span>}
                        </div>
                      )}
                      {r.phone && !r.waNumber && <p className="text-[11px] text-muted">Add the country code (+...) to check WhatsApp.</p>}
                      {r.socials.length > 0 && (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {r.socials.map((s) => <IconButton key={s.url} small align="left" href={s.url} label={`${s.name}: ${shown(s.url)}`}><SocialIcon name={s.name} /></IconButton>)}
                        </div>
                      )}
                      {!r.email && !r.phone && !r.socials.length && <span className="text-slate2">-</span>}
                    </td>
                    <td>
                      <div className="flex w-max items-center gap-1.5">
                        {r.url && (
                          <>
                            {active
                              ? <IconButton label="Stop" disabled={pending} onClick={() => run(() => stopRowsAction([r.key]))}><StopIcon /></IconButton>
                              : <IconButton label={r.analysis === "Completed" ? "Analyze again" : "Analyze website"} disabled={pending} onClick={() => analyze([r.key])}>{r.analysis === "Completed" ? <RetryIcon /> : <AnalyzeIcon />}</IconButton>}
                            <IconButton highlight={!r.hasPage} label={r.hasPage ? "Edit demo" : "Generate demo"} onClick={() => setBuilding(r.key)}>{r.hasPage ? <PencilIcon /> : <SparkIcon />}</IconButton>
                            {(r.text || r.findings.length > 0 || r.about.length > 0) && <IconButton label={open === r.key ? "Close results" : "View results"} active={open === r.key} onClick={() => setOpen(open === r.key ? "" : r.key)}><EyeIcon /></IconButton>}
                            {r.demoUrl && <IconButton label="Open demo" href={r.demoUrl}><OpenIcon /></IconButton>}
                            {r.hasPage && !r.published && r.demo === "Ready" && <IconButton label="Publish demo" disabled={pending} onClick={() => confirm(`Put the demo for ${r.name} on the public website?`) && run(() => publishDemoAction(r.key))}><UploadIcon /></IconButton>}
                          </>
                        )}
                        <IconButton label={r.demoId ? "Email" : "Email: press Search New Leads first"} disabled={!r.demoId} onClick={() => setMailing(r.key)}><MailIcon /></IconButton>
                      </div>
                    </td>
                  </tr>
                  {open === r.key && (
                    <tr className="bg-mist">
                      <td colSpan={2} />
                      <td colSpan={3}>
                        <div className="grid gap-4 lg:grid-cols-2">
                          <div className="border border-slate2/30 bg-white p-4">
                            <p className="mb-2 font-semibold text-ink">Problems found</p>
                            {r.findings.length ? <ul className="list-disc space-y-1 pl-5">{r.findings.map((f) => <li key={f}>{f}</li>)}</ul> : <p>Nothing recorded.</p>}
                            {r.analysisId && <Link href={`/analysis/${r.analysisId}`} className="mt-3 inline-block text-sm font-semibold text-brand underline">Full analysis</Link>}
                          </div>
                          {r.about.length > 0 && (
                            <dl className="border border-slate2/30 bg-white p-4">
                              {r.about.map((a) => (
                                <Fragment key={a.label}>
                                  <dt className="font-semibold text-ink">{a.label}</dt>
                                  <dd className="mb-2 break-words">{a.value}</dd>
                                </Fragment>
                              ))}
                            </dl>
                          )}
                          {r.text && (
                            <div className="border border-slate2/30 bg-white p-4">
                              <p className="mb-3"><span className="font-semibold text-ink">Subject:</span> {r.subject}</p>
                              {r.hasPage && !r.published && <p className="mb-3 border-l-4 border-amber-700 pl-3 text-amber-700">The demo is not published, so this text has no link to it. Press Publish first.</p>}
                              <pre className="whitespace-pre-wrap break-words font-sans text-sm">{r.text}</pre>
                              <div className="mt-4 flex flex-wrap items-center gap-4">
                                <button className="btn" onClick={() => copy(r.key, `Subject: ${r.subject}\n\n${r.text}`)}>{copied === r.key ? "Copied" : "Copy proposal"}</button>
                                <button type="button" className={small} onClick={() => setMailing(r.key)}>Email</button>
                              </div>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
            {!list.length && <tr><td colSpan={5} className="text-slate2">No business matches these filters.</td></tr>}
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
      {watched.length > 0 && <Progress rows={watched} starting={pending} workerOn={workerOn} onClose={() => setWatching([])} />}
      {current && (
        <Modal title={`Demo for ${current.name}`} onClose={() => setBuilding("")}>
          <DemoPrompt key={current.key} row={current} skills={skills} templates={templates} />
        </Modal>
      )}
      {writing && (
        <Modal title={`Email ${writing.name}`} onClose={() => setMailing("")}>
          <EmailComposer brand={brand} reminder={reminder} key={writing.key} popup versions={writing.versions} sendOn={emailLink(writing) ?? ""} close={() => setMailing("")}
            written={writing.body ? { subject: writing.subject, body: writing.body } : undefined}
            row={{ website: writing.url, id: writing.demoId, business: writing.name, email: writing.email, built: writing.hasPage, link: writing.link, lastSent: writing.lastSent, unsubscribed: writing.unsubscribed }} />
        </Modal>
      )}
    </>
  );
}
