"use client";

import Link from "next/link";
import { EyeIcon, RetryIcon, TrashIcon } from "@/components/icons";
import { Refresh, useRun, useSelection } from "@/components/studio/shared";
import { deleteAnalysisAction, retryAnalysisAction } from "@/lib/analysis-actions";
import type { AnalysisView } from "@/lib/analysis-data";

const BADGE: Record<string, string> = {
  QUEUED: "border-slate2 text-slate2",
  RUNNING: "border-brand bg-brand text-white",
  DONE: "border-accent text-ink",
  FAILED: "border-red-700 text-red-700",
};
const LABEL: Record<string, string> = { QUEUED: "Waiting", RUNNING: "Running", DONE: "Done", FAILED: "Failed" };

export function StatusBadge({ status }: { status: string }) {
  return <span className={`inline-block whitespace-nowrap border px-2 py-0.5 text-xs font-bold uppercase tracking-wide ${BADGE[status]}`}>{LABEL[status]}</span>;
}

const seconds = (ms: number | null) => (ms == null ? null : `${(ms / 1000).toFixed(1)}s`);

function Btn({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button type="button" title={label} aria-label={label} disabled={disabled} onClick={onClick}
      className="inline-flex size-8 items-center justify-center border border-brand text-brand transition-colors hover:bg-brand hover:text-white disabled:cursor-not-allowed disabled:opacity-40">
      {children}<span className="sr-only">{label}</span>
    </button>
  );
}

export function AnalysisTable({ rows, studio, selectable = true }: { rows: AnalysisView[]; studio: boolean; selectable?: boolean }) {
  const { run, pending, notice } = useRun();
  const pick = useSelection(rows.map((r) => r.id));
  const none = <span className="text-slate2">-</span>;
  const active = rows.some((r) => r.status === "QUEUED" || r.status === "RUNNING");
  const finished = rows.filter((r) => r.status === "DONE").length;

  return (
    <>
      <Refresh active={active} />
      {notice}
      {active && (
        <p className="mb-3 text-sm font-semibold text-ink" role="status">
          {finished} of {rows.length} finished{rows.some((r) => r.status === "FAILED") ? `, ${rows.filter((r) => r.status === "FAILED").length} failed` : ""}. This page updates by itself.
        </p>
      )}
      {selectable && pick.selected.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-3 border-l-4 border-accent bg-white px-4 py-2 text-sm">
          <span className="font-semibold">{pick.selected.length} selected</span>
          {studio && <button className="font-semibold text-brand underline disabled:opacity-40" disabled={pending} onClick={() => run(() => retryAnalysisAction(pick.selected), pick.clear)}>Run again</button>}
          <button className="font-semibold text-red-700 underline disabled:opacity-40" disabled={pending} onClick={() => confirm(`Remove ${pick.selected.length} analyses? This cannot be undone.`) && run(() => deleteAnalysisAction(pick.selected), pick.clear)}>Remove</button>
        </div>
      )}
      <div className="overflow-x-auto border-t-4 border-brand bg-white">
        <table className="w-full min-w-[1100px] text-left text-sm [&_td]:px-3 [&_td]:py-3 [&_td]:align-top [&_th]:px-3 [&_th]:py-3 [&_tr]:border-b [&_tr]:border-mist">
          <thead>
            <tr className="font-display uppercase tracking-[0.1em] text-ink">
              {selectable && <th className="w-8">{pick.all}</th>}
              <th>Website</th><th>Status</th><th>Email</th><th>Phone</th><th>Social links</th><th>Design</th><th>Speed</th><th>Problems</th><th>Lead</th><th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const done = r.status === "DONE";
              return (
                <tr key={r.id}>
                  {selectable && <td>{pick.box(r.id, r.host)}</td>}
                  <td className="min-w-52 max-w-64">
                    <Link href={`/analysis/${r.id}`} className="block truncate font-semibold text-brand underline" title={r.url}>{r.host}</Link>
                    {r.businessName && <span className="block truncate text-xs">{r.businessName}</span>}
                  </td>
                  <td className="min-w-32">
                    <StatusBadge status={r.status} />
                    {r.status === "RUNNING" && r.step && <span className="mt-1 block text-xs">{r.step}...</span>}
                    {r.status === "QUEUED" && !studio && <span className="mt-1 block text-xs">Waiting for your computer</span>}
                    {r.status === "FAILED" && <span className="mt-1 block max-w-56 text-xs text-red-700">{r.error}</span>}
                  </td>
                  <td className="break-all">
                    {!done ? none : r.emails.length ? (
                      <><a href={`mailto:${r.emails[0].value}`} className="underline">{r.emails[0].value}</a>{r.emails.length > 1 && <span className="block text-xs">+{r.emails.length - 1} more</span>}</>
                    ) : <span className="whitespace-nowrap text-amber-700">not found</span>}
                  </td>
                  <td className="whitespace-nowrap">
                    {!done ? none : r.phones.length ? (
                      <><a href={`tel:${r.phones[0].value.replace(/[^\d+]/g, "")}`} className="underline">{r.phones[0].value}</a>{r.phones.length > 1 && <span className="block text-xs">+{r.phones.length - 1} more</span>}</>
                    ) : <span className="text-amber-700">not found</span>}
                  </td>
                  <td>
                    {!done ? none : r.socials.length ? (
                      <div className="flex max-w-52 flex-wrap gap-1.5">
                        {[...new Map(r.socials.map((s) => [s.platform, s])).values()].map((s) => (
                          <a key={s.platform} href={s.url} target="_blank" rel="noreferrer" title={s.url} className="border border-slate2/50 px-2 py-0.5 text-xs font-semibold hover:border-brand hover:text-brand">{s.platform}</a>
                        ))}
                      </div>
                    ) : <span className="text-amber-700">none found</span>}
                  </td>
                  <td className="whitespace-nowrap">{done && r.score != null ? <span title="Estimated from the page structure, not a visual review">{r.score}/10</span> : none}</td>
                  <td className="whitespace-nowrap">{done && r.loadMs ? seconds(r.loadMs) : none}</td>
                  <td className="whitespace-nowrap">{done ? <>{r.issues.length}{r.high > 0 && <span className="ml-1 text-xs font-semibold text-red-700">({r.high} high)</span>}</> : none}</td>
                  <td className="max-w-40 text-xs">{r.clientName ? <><Link href={`/leads/${r.clientId}`} className="font-semibold text-brand underline">{r.clientName}</Link>{r.applied && <span className="block">{r.applied}</span>}</> : none}</td>
                  <td>
                    <div className="flex gap-1.5">
                      <Link href={`/analysis/${r.id}`} title="View analysis" aria-label="View analysis" className="inline-flex size-8 items-center justify-center border border-brand text-brand transition-colors hover:bg-brand hover:text-white"><EyeIcon /><span className="sr-only">View analysis</span></Link>
                      {studio && (r.status === "DONE" || r.status === "FAILED") && <Btn label="Run again" disabled={pending} onClick={() => run(() => retryAnalysisAction([r.id]))}><RetryIcon /></Btn>}
                      <Btn label="Remove" disabled={pending} onClick={() => confirm(`Remove the analysis of ${r.host}?`) && run(() => deleteAnalysisAction([r.id]))}><TrashIcon /></Btn>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
