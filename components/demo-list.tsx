"use client";

import Link from "next/link";
import { useState } from "react";
import { EmailComposer } from "@/components/email-composer";
import { ScheduleForm } from "@/components/schedule-form";
import { When } from "@/components/when";
import { Modal } from "@/components/workflow/modal";
import { AnalyzeIcon, ClockIcon, LockIcon, MailIcon, RetryIcon, SparkIcon, UploadIcon } from "@/components/icons";
import { Refresh, useRun } from "@/components/studio/shared";
import { analyzeLeadAction } from "@/lib/analysis-actions";
import { uploadAction } from "@/lib/editor-actions";
import type { Brand } from "@/lib/email-design";
import { splitEmails } from "@/lib/emails";
import type { Reminder } from "@/lib/reminder";
import type { Versions } from "@/lib/services";
import { SCHEDULE_LABEL, stepName, type Schedule, type ScheduleStatus } from "@/lib/schedule";
import { buildControlAction } from "@/lib/studio-actions";

export type DemoRow = {
  id: string; title: string; business: string; clientId: string; email: string; phone: string; location: string;
  website: string | null; socials: { name: string; url: string }[]; stage: string; url: string | null;
  generated: boolean; status: string; built: boolean; error: string | null; link: string | null; lastSent?: string; unsubscribed?: string[]; schedule?: Schedule; writingEmail?: boolean; versions?: Versions; written?: { subject: string; body: string };
};

const TONE: Record<ScheduleStatus, string> = { SCHEDULED: "border-brand text-brand", SENDING: "border-amber-700 text-amber-700", SENT: "border-green-700 text-green-700", FAILED: "border-red-700 text-red-700", CANCELLED: "border-slate2 text-slate2" };

const WAITING: Record<string, string> = { QUEUED: "Waiting for Claude...", BUILDING: "Claude is building it..." };
const HEAD = ["Business", "Phone", "Email", "Website", "Social links", "Demo", "Stage", "Actions"];

/** A square icon button. The words stay for screen readers and show as a tooltip. */
function IconButton({ label, children, onClick, disabled, active }: { label: string; children: React.ReactNode; onClick: () => void; disabled?: boolean; active?: boolean }) {
  return (
    <button type="button" title={label} aria-label={label} aria-pressed={active} disabled={disabled} onClick={onClick}
      className={`inline-flex size-9 items-center justify-center border border-brand transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${active ? "bg-brand text-white" : "text-brand hover:bg-brand hover:text-white"}`}>
      {children}
      <span className="sr-only">{label}</span>
    </button>
  );
}

/** How a web address reads in a table: no https:// and no trailing slash. */
const shown = (url: string) => url.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "");

export function DemoList({ rows, studio, write, reminder, brand }: { brand: Brand; reminder: Reminder; rows: DemoRow[]; studio: boolean; write?: string }) {
  const { run, pending, notice } = useRun();
  const [open, setOpen] = useState(write);
  const writing = rows.find((r) => r.id === open);
  const [timing, setTiming] = useState<string>();
  const scheduling = rows.find((r) => r.id === timing);
  const none = <span className="text-slate2">-</span>;
  return (
    <>
      <Refresh active={rows.some((r) => r.status in WAITING || r.writingEmail || r.schedule?.status === "SENDING")} />
      {notice}
      <div className="overflow-x-auto border-t-4 border-brand bg-white">
        <table className="w-full min-w-[1180px] text-left text-sm [&_td]:px-3 [&_td]:py-3 [&_td]:align-top [&_th]:px-3 [&_th]:py-3 [&_tr]:border-b [&_tr]:border-mist">
          <thead>
            <tr className="font-display uppercase tracking-[0.1em] text-ink">{HEAD.map((h) => <th key={h}>{h}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className={open === r.id ? "bg-mist" : ""}>
                <td className="min-w-44">
                  <Link href={`/leads/${r.id}`} className="font-semibold text-brand underline">{r.business}</Link>
                  {r.location && <span className="block max-w-56 text-xs">{r.location}</span>}
                </td>
                <td className="whitespace-nowrap">{r.phone ? <a href={`tel:${r.phone.replace(/[^\d+]/g, "")}`} className="underline">{r.phone}</a> : none}</td>
                <td className="break-all">{r.email ? splitEmails(r.email).map((e) => <a key={e} href={`mailto:${e}`} className="block underline">{e}</a>) : <span className="whitespace-nowrap text-amber-700">none yet</span>}</td>
                <td className="max-w-60">{r.website ? <a href={r.website} target="_blank" rel="noreferrer" title={r.website} className="block truncate underline">{shown(r.website)}</a> : <span className="text-amber-700">no website</span>}</td>
                <td>
                  {r.socials.length ? (
                    <div className="flex max-w-48 flex-wrap gap-1.5">
                      {r.socials.map((s) => <a key={s.url} href={s.url} target="_blank" rel="noreferrer" className="border border-slate2/50 px-2 py-0.5 text-xs font-semibold hover:border-brand hover:text-brand">{s.name}</a>)}
                    </div>
                  ) : none}
                </td>
                <td className="whitespace-nowrap">
                  {r.status in WAITING ? <span className="font-semibold text-ink">{WAITING[r.status]}</span>
                    : r.built ? <a href={r.url ?? `/leads/${r.id}/preview`} target="_blank" rel="noreferrer" className="font-semibold text-brand underline">{r.url ? "Open demo" : "Preview"}</a>
                    : <span>No demo</span>}
                  {r.status === "FAILED" && <span className="mt-1 block max-w-64 text-xs text-red-700">{r.error}</span>}
                </td>
                <td className="whitespace-nowrap">
                  {r.stage}
                  {r.writingEmail && <span role="status" className="mt-1 block text-xs font-semibold text-brand">Writing email...</span>}
                  {r.schedule && (
                    <button type="button" onClick={() => setTiming(r.id)} className={`mt-1 block border px-2 py-0.5 text-left text-xs font-semibold ${TONE[r.schedule.status]}`}>
                      {SCHEDULE_LABEL[r.schedule.status]}{r.schedule.step ? `: ${stepName(r.schedule.step).toLowerCase()}` : ""}<span className="block font-normal"><When iso={r.schedule.at} /></span>
                      {r.schedule.byHand && r.schedule.status === "SENT" && <span className="block font-normal">Last one: by hand</span>}
                    </button>
                  )}
                </td>
                <td>
                  <div className="flex w-max flex-wrap items-center gap-1.5">
                    {studio && r.generated && !r.built && !(r.status in WAITING) && (
                      <IconButton label={r.status === "FAILED" ? "Retry demo" : "Generate demo"} disabled={pending} onClick={() => run(() => buildControlAction("start", [r.id]))}>
                        {r.status === "FAILED" ? <RetryIcon /> : <SparkIcon />}
                      </IconButton>
                    )}
                    {!studio && r.generated && !r.built && !(r.status in WAITING) && (
                      <button type="button" disabled title="Local Machine Required: demos are built on your own computer." aria-label="Demo: Local Machine Required" className="inline-flex size-9 cursor-not-allowed items-center justify-center border border-dashed border-slate2 bg-mist text-slate2">
                        <LockIcon />
                      </button>
                    )}
                    {r.built && r.generated && !r.link && (
                      <IconButton label="Upload to live" disabled={pending} onClick={() => confirm(`Upload ${r.business} to the live site? Anyone with the link can then see it.`) && run(() => uploadAction([r.id]))}><UploadIcon /></IconButton>
                    )}
                    {r.website && <IconButton label="Analyze website" disabled={pending} onClick={() => run(() => analyzeLeadAction(r.clientId))}><AnalyzeIcon /></IconButton>}
                    <IconButton label="Write email" active={open === r.id} onClick={() => setOpen(r.id)}><MailIcon /></IconButton>
                    <IconButton label="Schedule email" onClick={() => setTiming(r.id)}><ClockIcon /></IconButton>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {scheduling && <ScheduleForm key={scheduling.id} row={scheduling} schedule={scheduling.schedule} written={scheduling.written} versions={scheduling.versions} reminder={reminder} close={() => setTiming(undefined)} />}
      {writing && (
        <Modal key={writing.id} title={`Email ${writing.business}`} onClose={() => setOpen(undefined)}>
          <EmailComposer popup brand={brand} reminder={reminder} row={writing} written={writing.written} versions={writing.versions} close={() => setOpen(undefined)} />
        </Modal>
      )}
    </>
  );
}
