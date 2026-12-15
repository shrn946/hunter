"use client";

import Link from "next/link";
import { Fragment, useState } from "react";
import { EmailComposer } from "@/components/email-composer";
import { Table } from "@/components/list";
import { LocalOnly, Refresh, useRun } from "@/components/studio/shared";
import { small } from "@/components/studio/styles";
import { uploadAction } from "@/lib/editor-actions";
import { buildControlAction } from "@/lib/studio-actions";

export type DemoRow = {
  id: string; title: string; business: string; email: string; url: string | null; deployment: string;
  generated: boolean; status: string; built: boolean; error: string | null; link: string | null; footer: string; plainFooter: string;
};

const WAITING: Record<string, string> = { QUEUED: "Waiting for Claude...", BUILDING: "Claude is building it..." };

export function DemoList({ rows, studio, write }: { rows: DemoRow[]; studio: boolean; write?: string }) {
  const { run, pending, notice } = useRun();
  const [open, setOpen] = useState(write);
  const writing = rows.find((r) => r.id === open);
  return (
    <>
      <Refresh active={rows.some((r) => r.status in WAITING)} />
      {notice}
      <Table head={["Demo", "Client", "Address", "Deployment", "Actions"]}>
        {rows.map((r) => (
          <Fragment key={r.id}>
            <tr className={open === r.id ? "bg-mist" : ""}>
              <td><Link href={`/leads/${r.id}`} className="font-semibold text-brand underline">{r.title}</Link></td>
              <td>{r.business}</td>
              <td>
                {r.url ? <a href={r.url} target="_blank" rel="noreferrer" className="underline">Open demo</a>
                  : r.built && <a href={`/leads/${r.id}/preview`} target="_blank" rel="noreferrer" className="underline">Preview</a>}
              </td>
              <td>{r.deployment}</td>
                <td>
                  <div className="flex flex-wrap items-center gap-2">
                    {r.status in WAITING && <span className="font-semibold text-ink">{WAITING[r.status]}</span>}
                    {studio && r.generated && !r.built && !(r.status in WAITING) && (
                      <button className={small} disabled={pending} onClick={() => run(() => buildControlAction("start", [r.id]))}>{r.status === "FAILED" ? "Retry demo" : "Generate demo"}</button>
                    )}
                    {!studio && r.generated && !r.built && !(r.status in WAITING) && <LocalOnly />}
                    {r.built && r.generated && !r.link && <button className={small} disabled={pending} onClick={() => confirm(`Upload ${r.business} to the live site? Anyone with the link can then see it.`) && run(() => uploadAction([r.id]))}>Upload to live</button>}
                    <button className={small} onClick={() => setOpen(open === r.id ? undefined : r.id)}>Write email</button>
                  </div>
                  {r.status === "FAILED" && <span className="mt-1 block max-w-64 text-xs text-red-700">{r.error}</span>}
                </td>
            </tr>
          </Fragment>
        ))}
      </Table>
      {writing && <EmailComposer key={writing.id} row={writing} close={() => setOpen(undefined)} />}
    </>
  );
}
