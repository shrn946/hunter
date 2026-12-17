"use client";

import Link from "next/link";
import { useState } from "react";
import { buildControlAction, pauseAction, writeProposalsAction } from "@/lib/studio-actions";
import { applyPromptAction, setModelAction, uploadAction, type Template } from "@/lib/editor-actions";
import { MODELS } from "@/lib/models";
import { DemoEditor } from "./demo-editor";
import { PromptBox } from "./prompt-box";
import { LocalOnly, useRun, useSelection } from "./shared";
import { panel, small, table } from "./styles";

export type Site = { id: string; business: string; url: string | null; slug: string; status: string; error: string | null; published: boolean; built: boolean; version: number; proposal: string | null; email: string; prompt: string; details: string; upload: "none" | "current" | "changed"; link: string | null };

const LABEL: Record<string, string> = { NONE: "Pending", QUEUED: "Queued", BUILDING: "Processing", DONE: "Demo Created", FAILED: "Failed" };

export function Generation({ sites, paused, templates, model, studio }: { sites: Site[]; paused: boolean; templates: Template[]; model: string; studio: boolean }) {
  const { run, pending, notice } = useRun();
  const pick = useSelection(sites.map((s) => s.id));
  const [preview, setPreview] = useState<string>();
  const [editing, setEditing] = useState<string>();
  const [bulk, setBulk] = useState("");
  const edited = sites.find((s) => s.id === editing);
  const toUpload = sites.filter((s) => s.built && s.upload !== "current" && pick.selected.includes(s.id)).map((s) => s.id);
  const shown = sites.find((s) => s.id === preview);
  const ids = (statuses: string[]) => sites.filter((s) => statuses.includes(s.status)).map((s) => s.id);
  const waiting = ids(["NONE"]);
  const failed = ids(["FAILED"]);
  const active = ids(["QUEUED", "BUILDING"]);
  const control = (action: "start" | "stop", list: string[]) => run(() => buildControlAction(action, list), pick.clear);

  return (
    <>
      {notice}
      {!studio && <p className="mb-4 border-l-4 border-accent bg-white px-4 py-3 text-sm">Generate demo: Local Machine Required. Demos built on your computer show here.</p>}
      {studio && <div className="mb-4 flex flex-wrap items-center gap-3 text-sm">
        <label className="font-semibold text-ink">Claude model{" "}
          <select name="model" value={model} disabled={pending} onChange={(e) => run(() => setModelAction(e.target.value))} className="border border-slate2/40 bg-white px-2 py-1 font-normal">
            {Object.keys(MODELS).map((m) => <option key={m}>{m}</option>)}
          </select>
        </label>
        <details className="w-full">
          <summary className="cursor-pointer font-semibold text-brand">One prompt for several demos</summary>
          <div className="mt-3">
            <PromptBox name="bulkPrompt" value={bulk} onChange={setBulk} templates={templates} label="Prompt for the selected demos" />
            <button type="button" className={`${small} mt-2`} disabled={pending || !bulk.trim() || !pick.selected.length} onClick={() => run(() => applyPromptAction(pick.selected, bulk))}>Apply to selected ({pick.selected.length})</button>
          </div>
        </details>
      </div>}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        {studio && <>
        <button className="btn" disabled={pending || !waiting.length} onClick={() => control("start", waiting)}>Start all pending ({waiting.length})</button>
        <button className={small} disabled={pending} onClick={() => run(() => pauseAction(!paused))}>{paused ? "Resume" : "Pause"}</button>
        <button className={small} disabled={pending || !active.length} onClick={() => control("stop", active)}>Stop all</button>
        <button className={small} disabled={pending || !failed.length} onClick={() => control("start", failed)}>Retry failed ({failed.length})</button>
        <button className={small} disabled={pending || !pick.selected.length} onClick={() => control("start", pick.selected)}>Start selected</button>
        </>}
        <button className={small} disabled={pending || !toUpload.length} onClick={() => confirm(`Upload ${toUpload.length} demo(s) to the live site? Anyone with the link can then see them.`) && run(() => uploadAction(toUpload), pick.clear)}>Upload selected to live</button>
        {studio && paused && <strong className="text-sm text-amber-700">Paused: queued demos are waiting.</strong>}
      </div>
      <div className={panel}>
        <table className={table}>
          <thead><tr><th>{pick.all}</th><th>Business</th><th>Website</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>
            {sites.length === 0 && <tr><td colSpan={5}>No websites yet. Add one under Add Client.</td></tr>}
            {sites.map((s) => (
              <tr key={s.id}>
                <td>{pick.box(s.id, s.business)}</td>
                <td><Link href={`/leads/${s.id}`} className="font-semibold text-brand underline">{s.business}</Link></td>
                <td className="max-w-56 break-all">{s.url && <a href={s.url} target="_blank" rel="noreferrer" className="underline">{s.url}</a>}</td>
                <td>
                  <span className={s.status === "FAILED" ? "font-semibold text-red-700" : "font-semibold text-ink"}>{LABEL[s.status]}</span>
                  {s.status === "FAILED" && <span className="block max-w-64 text-xs text-red-700">{s.error}</span>}
                </td>
                <td>
                  <div className="flex flex-wrap gap-2">
                    <button className={small} onClick={() => setEditing(editing === s.id ? undefined : s.id)}>Edit</button>
                    {studio && (s.status === "NONE" || s.status === "FAILED") && <button className={small} disabled={pending} onClick={() => control("start", [s.id])}>{s.status === "FAILED" ? "Retry" : "Generate"}</button>}
                    {!studio && (s.status === "NONE" || s.status === "FAILED") && <LocalOnly />}
                    {studio && (s.status === "QUEUED" || s.status === "BUILDING") && <button className={small} disabled={pending} onClick={() => control("stop", [s.id])}>Stop</button>}
                    {s.built && <button className={small} onClick={() => setPreview(preview === s.id ? undefined : s.id)}>Compare</button>}
                    {s.built && !s.proposal && <button className={small} disabled={pending} onClick={() => run(() => writeProposalsAction([s.id]))}>Write proposal</button>}
                    {s.built && s.upload !== "current" && <button className={small} disabled={pending} onClick={() => confirm(`Upload ${s.business} to the live site? Anyone with the link can then see it.`) && run(() => uploadAction([s.id]))}>{s.upload === "changed" ? "Upload changes" : "Upload to live"}</button>}
                    {s.published && <a className={small} href={s.upload === "none" ? `/d/${s.slug}` : s.link!} target="_blank" rel="noreferrer">Demo link</a>}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {edited && <DemoEditor studio={studio} key={edited.id} site={edited} templates={templates} close={() => setEditing(undefined)} />}
      {shown && (
        <div className="mt-6 grid gap-4 lg:grid-cols-2">
          <figure>
            <figcaption className="mb-2 text-sm font-semibold text-ink">
              Original website. Some sites refuse to appear here: <a className="text-brand underline" href={shown.url ?? "#"} target="_blank" rel="noreferrer">open it in a new tab</a>.
            </figcaption>
            {shown.url && <iframe title="Original website" src={shown.url} sandbox="allow-scripts" referrerPolicy="no-referrer" className="h-[600px] w-full border border-slate2/40 bg-white" />}
          </figure>
          <figure>
            <figcaption className="mb-2 text-sm font-semibold text-ink">
              Redesigned demo. <a className="text-brand underline" href={`/leads/${shown.id}/preview`} target="_blank" rel="noreferrer">Open full page</a>{studio && <> or <Link className="text-brand underline" href={`/leads/${shown.id}`}>ask for changes</Link></>}.
            </figcaption>
            <iframe key={shown.version} title="Redesigned demo" src={`/leads/${shown.id}/preview`} sandbox="allow-scripts" className="h-[600px] w-full border border-slate2/40 bg-white" />
          </figure>
        </div>
      )}
    </>
  );
}
