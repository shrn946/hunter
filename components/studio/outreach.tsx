"use client";

import { useState } from "react";
import { approveAction, saveProposalAction, sendAction, sendTestAction, writeProposalsAction, type Result } from "@/lib/studio-actions";
import { useRun, useSelection } from "./shared";
import { panel, small, table } from "./styles";

export type Mail = {
  demoId: string; business: string; to: string | null;
  id: string | null; status: string; subject: string; body: string; error: string | null;
  /** The finished message, exactly as it would be sent. */
  preview: string;
  stage: "Draft" | "Ready" | "Sending" | "Sent" | "Failed" | null;
};

function Editor({ mail, run, pending }: { mail: Mail; run: (a: () => Promise<Result>) => void; pending: boolean }) {
  const [subject, setSubject] = useState(mail.subject);
  const [body, setBody] = useState(mail.body);
  const [instructions, setInstructions] = useState("");
  const changed = subject !== mail.subject || body !== mail.body;
  return (
    <div className="mt-4 grid gap-4 border-t-4 border-accent bg-white p-5 lg:grid-cols-2">
      <div>
        <h3 className="mb-3 text-xl font-bold tracking-wide text-ink">{mail.business}</h3>
        <label className="block text-sm font-semibold text-ink">Subject<input name="subject" value={subject} onChange={(e) => setSubject(e.target.value)} className="field mt-1 font-normal" /></label>
        <label className="mt-3 block text-sm font-semibold text-ink">Message<textarea name="body" value={body} onChange={(e) => setBody(e.target.value)} rows={12} className="field mt-1 font-normal" /></label>
        <div className="mt-3 flex flex-wrap gap-2">
          <button className={small} disabled={pending || !changed} onClick={() => run(() => saveProposalAction(mail.id!, subject, body))}>Save changes</button>
          <button className={small} disabled={pending || changed || mail.status !== "DRAFT"} onClick={() => run(() => approveAction([mail.id!]))}>Approve and publish demo</button>
          <button className={small} disabled={pending || changed} onClick={() => run(() => sendTestAction(mail.id!))}>Send test to me</button>
        </div>
        <label className="mt-4 block text-sm font-semibold text-ink">Instructions for a new version (optional)<input value={instructions} onChange={(e) => setInstructions(e.target.value)} className="field mt-1 font-normal" /></label>
        <button className={`${small} mt-2`} disabled={pending} onClick={() => confirm("Replace this text with a new version from Claude?") && run(() => writeProposalsAction([mail.demoId], instructions))}>Regenerate</button>
      </div>
      <div>
        <p className="text-sm font-semibold text-ink">Preview of the saved email{mail.to ? ` to ${mail.to}` : " (no email address yet)"}</p>
        <div className="mt-2 whitespace-pre-wrap break-words border border-slate2/30 bg-mist p-4 text-sm text-ink"><strong>{mail.subject}</strong>{"\n\n"}{mail.preview}</div>
      </div>
    </div>
  );
}

export function Outreach({ mails, mode, mailReady }: { mails: Mail[]; mode: "proposals" | "emails"; mailReady: boolean }) {
  const { run, pending, notice } = useRun();
  const rows = mode === "emails" ? mails.filter((m) => m.body) : mails;
  const key = (m: Mail) => (mode === "emails" ? m.id! : m.demoId);
  const pick = useSelection(rows.map(key));
  const [open, setOpen] = useState<string>();
  const [sending, setSending] = useState(false);
  const shown = rows.find((m) => m.demoId === open && m.body);
  const chosen = rows.filter((m) => pick.selected.includes(key(m)));
  const approved = chosen.filter((m) => m.status === "APPROVED" && m.stage !== "Sent");
  const unwritten = mails.filter((m) => !m.id).map((m) => m.demoId);

  function send(list: Mail[]) {
    if (!confirm(`Send ${list.length} email(s) now to:\n\n${list.map((m) => m.to).join("\n")}`)) return;
    setSending(true);
    run(async () => {
      const results: Result[] = [];
      // One at a time, so each client has its own result and history entry.
      for (const m of list) results.push(await sendAction(m.id!));
      setSending(false);
      const sent = results.filter((r) => r.ok).length;
      const problems = results.filter((r) => !r.ok).map((r) => r.message);
      return { ok: !problems.length, message: `${sent} sent.${problems.length ? ` ${problems.length} not sent: ${problems.join(" ")}` : ""}` };
    }, pick.clear);
  }

  return (
    <>
      {notice}
      {mode === "emails" && !mailReady && <p className="mb-4 border-l-4 border-amber-600 bg-white px-4 py-3 text-sm">Sending is off until <code>RESEND_API_KEY</code> (or <code>SMTP_USER</code> and <code>SMTP_PASSWORD</code>) is set in <code>.env</code> (or in the hosting settings).</p>}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        {mode === "proposals" ? (
          <>
            <button className="btn" disabled={pending || !unwritten.length} onClick={() => run(() => writeProposalsAction(unwritten))}>Write all missing ({unwritten.length})</button>
            <button className={small} disabled={pending || !pick.selected.length} onClick={() => run(() => writeProposalsAction(pick.selected), pick.clear)}>Write or rewrite selected</button>
          </>
        ) : (
          <>
            <button className={small} disabled={pending || !chosen.some((m) => m.status === "DRAFT")} onClick={() => run(() => approveAction(chosen.map((m) => m.id!)), pick.clear)}>Approve selected</button>
            <button className="btn" disabled={pending || sending || !mailReady || !approved.length} onClick={() => send(approved)}>Send approved ({approved.length})</button>
          </>
        )}
      </div>
      <div className={panel}>
        <table className={table}>
          <thead><tr><th>{pick.all}</th><th>Business</th><th>Email</th><th>Subject</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={6}>{mode === "emails" ? "Write proposals first." : "Build a demo first."}</td></tr>}
            {rows.map((m) => {
              const writing = m.status === "QUEUED" || m.status === "GENERATING";
              return (
                <tr key={m.demoId}>
                  <td>{pick.box(key(m), m.business)}</td>
                  <td className="font-semibold text-ink">{m.business}</td>
                  <td className="break-all">{m.to ?? <span className="text-red-700">Missing</span>}</td>
                  <td>{m.subject}</td>
                  <td>
                    <span className="font-semibold text-ink">{writing ? "Writing" : mode === "emails" ? m.stage : m.status === "FAILED" ? "Failed" : m.body ? "Written" : "Not written"}</span>
                    {m.error && <span className="block max-w-64 text-xs text-red-700">{m.error}</span>}
                  </td>
                  <td>
                    <div className="flex flex-wrap gap-2">
                      {!m.id && <button className={small} disabled={pending} onClick={() => run(() => writeProposalsAction([m.demoId]))}>Write</button>}
                      {m.status === "FAILED" && <button className={small} disabled={pending} onClick={() => run(() => writeProposalsAction([m.demoId]))}>Retry</button>}
                      {m.body && <button className={small} onClick={() => setOpen(open === m.demoId ? undefined : m.demoId)}>{open === m.demoId ? "Close" : "Edit and preview"}</button>}
                      {mode === "emails" && m.status === "APPROVED" && m.stage !== "Sent" && <button className={small} disabled={pending || sending || !mailReady} onClick={() => send([m])}>Send</button>}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {shown && <Editor key={`${shown.id}-${shown.subject}-${shown.body}`} mail={shown} run={run} pending={pending} />}
    </>
  );
}
