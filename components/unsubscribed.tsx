"use client";

import { useRun } from "@/components/studio/shared";
import { small } from "@/components/studio/styles";
import { allowEmailAction } from "@/lib/unsubscribe-actions";

export function Unsubscribed({ rows }: { rows: { email: string; at: string; business: string }[] }) {
  const { run, pending, notice } = useRun();
  return (
    <>
      {notice}
      {rows.length ? (
        <ul className="max-h-96 divide-y divide-mist overflow-y-auto text-sm">
          {rows.map((r) => (
            <li key={r.email} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2">
              <span className="w-28 tabular-nums text-slate2">{r.at.slice(0, 10)}</span>
              <span className="break-all font-semibold text-ink">{r.email}</span>
              <span>{r.business}</span>
              <button type="button" className={`${small} ml-auto`} disabled={pending} onClick={() => confirm(`Allow emailing ${r.email} again? Only do this if they asked for it, or it was a test.`) && run(() => allowEmailAction(r.email))}>Allow again</button>
            </li>
          ))}
        </ul>
      ) : <p className="text-sm">Nobody has unsubscribed.</p>}
    </>
  );
}
