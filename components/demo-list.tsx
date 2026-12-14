"use client";

import Link from "next/link";
import { Fragment, useState } from "react";
import { Table } from "@/components/list";
import { Refresh, useRun } from "@/components/studio/shared";
import { small } from "@/components/studio/styles";
import { uploadAction } from "@/lib/editor-actions";
import { buildControlAction, sendDirectAction } from "@/lib/studio-actions";

export type DemoRow = {
  id: string; title: string; business: string; email: string; url: string | null; deployment: string;
  generated: boolean; status: string; built: boolean; error: string | null; link: string | null; footer: string; plainFooter: string;
};

const WAITING: Record<string, string> = { QUEUED: "Waiting for Claude...", BUILDING: "Claude is building it..." };

const template = (business: string, withDemo: boolean) => ({
  subject: withDemo ? `A new design for ${business}` : `An idea for ${business}'s website`,
  body: withDemo
    ? `Hello ${business} team,\n\nI had a look at your website and put together a new design idea for it. Would you like to take a look and tell me what you think?`
    : `Hello ${business} team,\n\nI had a look at your website and have a few ideas to make it easier to use on phones and bring you more enquiries. Would you be open to a short chat?`,
});

function Compose({ row, close }: { row: DemoRow; close: () => void }) {
  const { run, pending, notice } = useRun();
  const [withDemo, setWithDemo] = useState(!!row.link);
  const [to, setTo] = useState(row.email);
  const [mail, setMail] = useState(() => template(row.business, !!row.link));
  const label = "block text-sm font-semibold text-ink";

  function choose(next: boolean) {
    // Your own wording is kept; only the untouched starting text is swapped.
    const old = template(row.business, withDemo);
    if (mail.body === old.body && mail.subject === old.subject) setMail(template(row.business, next));
    setWithDemo(next);
  }

  return (
    <div className="grid max-w-3xl gap-3 border-l-4 border-accent bg-mist p-4">
      {notice}
      <div className="flex flex-wrap items-center gap-5 text-sm font-semibold text-ink">
        <label className="flex items-center gap-2"><input type="radio" checked={withDemo} disabled={!row.link} onChange={() => choose(true)} /> With the demo link</label>
        <label className="flex items-center gap-2"><input type="radio" checked={!withDemo} onChange={() => choose(false)} /> Without demo</label>
        {!row.link && <span className="font-normal">{row.built ? "Upload the demo to live to include its link." : "No demo link yet."}</span>}
      </div>
      <label className={label}>Send to<input name="to" type="email" value={to} onChange={(e) => setTo(e.target.value)} className="field mt-1 font-normal" /></label>
      <label className={label}>Subject<input name="subject" maxLength={190} value={mail.subject} onChange={(e) => setMail({ ...mail, subject: e.target.value })} className="field mt-1 font-normal" /></label>
      <label className={label}>Message<textarea name="body" rows={6} maxLength={5000} value={mail.body} onChange={(e) => setMail({ ...mail, body: e.target.value })} className="field mt-1 font-normal" /></label>
      <details open>
        <summary className="cursor-pointer text-sm font-semibold text-brand">Exactly what will be sent</summary>
        <pre className="mt-2 whitespace-pre-wrap break-words bg-white p-3 font-sans text-sm">{mail.body.trim() + (withDemo ? row.footer : row.plainFooter)}</pre>
      </details>
      <div className="flex flex-wrap gap-3">
        <button type="button" className="btn" disabled={pending || !to.trim()} onClick={() => confirm(`Send this email now to ${to}?`) && run(() => sendDirectAction({ demoId: row.id, to: to.trim(), ...mail, withDemo }))}>{pending ? "Sending..." : "Send email"}</button>
        <button type="button" className={small} onClick={close}>Close</button>
      </div>
    </div>
  );
}

export function DemoList({ rows, studio }: { rows: DemoRow[]; studio: boolean }) {
  const { run, pending, notice } = useRun();
  const [open, setOpen] = useState<string>();
  return (
    <>
      <Refresh active={rows.some((r) => r.status in WAITING)} />
      {notice}
      <Table head={["Demo", "Client", "Address", "Deployment", "Actions"]}>
        {rows.map((r) => (
          <Fragment key={r.id}>
            <tr>
              <td><Link href={`/demos/${r.id}`} className="font-semibold text-brand underline">{r.title}</Link></td>
              <td>{r.business}</td>
              <td>
                {r.url ? <a href={r.url} target="_blank" rel="noreferrer" className="underline">Open demo</a>
                  : r.built && <a href={`/demos/${r.id}/preview`} target="_blank" rel="noreferrer" className="underline">Preview</a>}
              </td>
              <td>{r.deployment}</td>
                <td>
                  <div className="flex flex-wrap items-center gap-2">
                    {r.status in WAITING && <span className="font-semibold text-ink">{WAITING[r.status]}</span>}
                    {studio && r.generated && !r.built && !(r.status in WAITING) && (
                      <button className={small} disabled={pending} onClick={() => run(() => buildControlAction("start", [r.id]))}>{r.status === "FAILED" ? "Retry demo" : "Generate demo"}</button>
                    )}
                    {r.built && r.generated && !r.link && <button className={small} disabled={pending} onClick={() => confirm(`Upload ${r.business} to the live site? Anyone with the link can then see it.`) && run(() => uploadAction([r.id]))}>Upload to live</button>}
                    <button className={small} onClick={() => setOpen(open === r.id ? undefined : r.id)}>Send email</button>
                  </div>
                  {r.status === "FAILED" && <span className="mt-1 block max-w-64 text-xs text-red-700">{r.error}</span>}
                </td>
            </tr>
            {open === r.id && <tr><td colSpan={5}><Compose row={r} close={() => setOpen(undefined)} /></td></tr>}
          </Fragment>
        ))}
      </Table>
    </>
  );
}
