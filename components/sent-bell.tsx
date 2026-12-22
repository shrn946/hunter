"use client";

import { useEffect, useState } from "react";
import { Modal } from "@/components/workflow/modal";
import { sentHistoryAction, type SentRow } from "@/lib/sent-actions";

const LABEL = { ACCEPTED: "Delivered to mail server", SENDING: "Sending", FAILED: "Failed" } as const;
const TONE = { ACCEPTED: "bg-green-100 text-green-800", SENDING: "bg-amber-100 text-amber-800", FAILED: "bg-red-100 text-red-800" } as const;

export function SentBell() {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<{ rows: SentRow[]; day: number } | null>(null);
  const load = () => sentHistoryAction().then(setData).catch(() => undefined);
  useEffect(() => {
    load();
    const t = setInterval(load, 60_000);
    return () => clearInterval(t);
  }, []);
  const failed = data?.rows.filter((r) => r.status === "FAILED" && Date.now() - Date.parse(r.at) < 864e5).length ?? 0;
  return (
    <>
      <button type="button" aria-label="Sent emails" title="Sent emails" onClick={() => { setOpen(true); load(); }} className="relative order-2 text-white hover:text-accent lg:order-none">
        <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0" /></svg>
        {data && data.day > 0 && <span className={`absolute -right-2 -top-2 min-w-4 rounded-full px-1 text-center text-[10px] font-bold text-white ${failed ? "bg-red-600" : "bg-accent"}`}>{data.day}</span>}
      </button>
      {open && (
        <Modal title="Sent emails" onClose={() => setOpen(false)}>
          <div className="p-5 text-sm">
            <p className="mb-3">{data ? `${data.day} in the last 24 hours (limit 20). Showing the latest ${data.rows.length}.` : "Loading…"} &quot;Delivered&quot; means the mail service accepted it; it cannot tell if it reached the inbox.</p>
            {data && !data.rows.length && <p>Nothing has been sent yet.</p>}
            {!!data?.rows.length && (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-left">
                  <thead><tr className="border-b border-mist text-xs uppercase tracking-wide text-ink"><th className="py-2 pr-3">Recipient</th><th className="pr-3">Website</th><th className="pr-3">Date</th><th className="pr-3">Time</th><th>Status</th></tr></thead>
                  <tbody>
                    {data.rows.map((r) => {
                      const d = new Date(r.at);
                      return (
                        <tr key={r.id} className="border-b border-mist align-top">
                          <td className="py-2 pr-3 break-all"><span className="font-semibold text-ink">{r.to}</span><br /><span className="text-xs">{r.name}</span></td>
                          <td className="pr-3 break-all">{r.website ? <a href={r.website} target="_blank" rel="noreferrer" className="underline">{r.website.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}</a> : "—"}</td>
                          <td className="pr-3 whitespace-nowrap">{d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}</td>
                          <td className="pr-3 whitespace-nowrap">{d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}</td>
                          <td><span className={`inline-block px-2 py-0.5 text-xs font-semibold ${TONE[r.status]}`}>{LABEL[r.status]}</span>{r.error && <span className="mt-1 block max-w-[16rem] text-xs text-red-700">{r.error.slice(0, 160)}</span>}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}
