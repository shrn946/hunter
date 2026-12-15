"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { autoStartAction, deleteLeadAction, reviewSendAction, saveReviewAction, startProjectsAction } from "@/lib/project-actions";
import { buildControlAction, pauseAction, writeProposalsAction } from "@/lib/studio-actions";
import { LocalOnly, useRun } from "./shared";
import { panel, small, table } from "./styles";

export type Project = {
  id: string; clientId: string; business: string; url: string | null; email: string; phone: string; status: string; error: string | null; built: boolean; version: number;
  proposal: { id: string; status: string; subject: string; body: string; error: string | null } | null;
  sent: string | null; sending: boolean; sendError: string | null;
  /** What follows your message in the email, including the demo link. */
  footer: string;
};

type Group = "working" | "review" | "sent" | "problem" | "waiting";
type Step = { group: Group; label: string; note?: string; action?: "start" | "stop" | "write" | "review" };

/** Where a project stands, and the one thing to do next. */
function step(p: Project): Step {
  if (p.status === "QUEUED" || p.status === "BUILDING") return { group: "working", label: p.status === "QUEUED" ? "Waiting for Claude" : "Reading the site and building", action: "stop" };
  if (p.status === "FAILED") return { group: "problem", label: "Demo failed", note: p.error ?? "", action: "start" };
  if (!p.built) return { group: "waiting", label: "No demo", action: "start" };
  if (p.sent) return { group: "sent", label: `Sent ${p.sent}`, action: "review" };
  if (p.sending) return { group: "working", label: "Sending" };
  if (!p.proposal) return { group: "waiting", label: "Demo ready", action: "write" };
  if (p.proposal.status === "QUEUED" || p.proposal.status === "GENERATING") return { group: "working", label: "Writing the proposal" };
  if (p.proposal.status === "FAILED") return { group: "problem", label: "Proposal failed", note: p.proposal.error ?? "", action: "write" };
  if (p.sendError) return { group: "problem", label: "Sending failed", note: p.sendError, action: "review" };
  return { group: "review", label: p.email ? "Ready to review" : "Needs an email address", action: "review" };
}

const FILTERS: [Group | "all", string][] = [["all", "All"], ["working", "Working"], ["review", "Ready to review"], ["sent", "Sent"], ["problem", "Problems"]];

function Review({ project, mailReady, close, onSent }: { project: Project; mailReady: boolean; close: () => void; onSent: () => void }) {
  const { run, pending, notice } = useRun();
  const proposal = project.proposal!;
  const [mail, setMail] = useState({ to: project.email, subject: proposal.subject, body: proposal.body });
  const data = { id: proposal.id, ...mail };
  const label = "block text-sm font-semibold text-ink";
  // Bring the panel into view when it opens, not on every keystroke.
  const ref = useCallback((el: HTMLElement | null) => el?.scrollIntoView({ block: "start" }), []);

  return (
    <section ref={ref} aria-label={`Review ${project.business}`} className="mt-6 border-t-4 border-accent bg-white p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3 className="text-xl font-bold tracking-wide text-ink">{project.business}</h3>
        <button type="button" className={small} onClick={close}>Close</button>
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <figure>
          <figcaption className="mb-2 text-sm font-semibold text-ink">
            The demo. <a className="text-brand underline" href={`/leads/${project.id}/preview`} target="_blank" rel="noreferrer">Full page</a>
            {project.url && <> · <a className="text-brand underline" href={project.url} target="_blank" rel="noreferrer">Their current website</a></>}
          </figcaption>
          <iframe key={project.version} title="Demo" src={`/leads/${project.id}/preview`} sandbox="allow-scripts" className="h-[640px] w-full border border-slate2/40 bg-white" />
        </figure>
        <div className="grid content-start gap-3">
          {notice}
          <label className={label}>Send to<input name="to" type="email" value={mail.to} onChange={(e) => setMail({ ...mail, to: e.target.value })} className="field mt-1 font-normal" /></label>
          <label className={label}>Subject<input name="subject" maxLength={190} value={mail.subject} onChange={(e) => setMail({ ...mail, subject: e.target.value })} className="field mt-1 font-normal" /></label>
          <label className={label}>Message<textarea name="body" rows={10} maxLength={5000} value={mail.body} onChange={(e) => setMail({ ...mail, body: e.target.value })} className="field mt-1 font-normal" /></label>
          <div className="bg-mist p-3">
            <p className="text-xs font-semibold uppercase text-ink">Added under your message</p>
            <pre className="mt-1 whitespace-pre-wrap break-words font-sans text-sm">{project.footer.trim()}</pre>
          </div>
          {project.sent ? (
            <p className="text-sm font-semibold text-ink">Sent {project.sent}.</p>
          ) : (
            <>
              <div className="flex flex-wrap gap-3">
                <button type="button" className="btn" disabled={pending || !mailReady || !mail.to.trim()} onClick={() => confirm(`Send this email now to ${mail.to}? The demo link becomes public.`) && run(() => reviewSendAction(data), onSent)}>{pending ? "Working..." : "Send"}</button>
                <button type="button" className={small} disabled={pending} onClick={() => run(() => saveReviewAction(data))}>Save</button>
                <button type="button" className={small} disabled={pending} onClick={() => confirm("Replace this text with a new version from Claude?") && run(() => writeProposalsAction([project.id]), close)}>Rewrite</button>
              </div>
              {!mailReady && <p className="text-sm text-amber-700">Sending is off until RESEND_API_KEY (or SMTP_PASSWORD) is set in the .env file.</p>}
            </>
          )}
        </div>
      </div>
    </section>
  );
}

export function Projects({ projects, studio, paused, mailReady }: { projects: Project[]; studio: boolean; paused: boolean; mailReady: boolean }) {
  const { run, pending, notice } = useRun();
  const [links, setLinks] = useState("");
  const [withDemo, setWithDemo] = useState(false);
  const [filter, setFilter] = useState<Group | "all">("all");
  const [open, setOpen] = useState<string>();
  const rows = projects.map((p) => ({ ...p, step: step(p) }));
  const shown = rows.filter((r) => filter === "all" || r.step.group === filter);
  const reviewing = rows.find((r) => r.id === open && r.proposal);

  /** After a send, the next project waiting for you opens by itself. */
  const next = () => setOpen(rows.find((r) => r.id !== open && r.step.group === "review")?.id ?? open);

  return (
    <>
      {studio && (
        <form className="mb-5 flex flex-wrap items-end gap-3 border-t-4 border-brand bg-white p-5" onSubmit={(e) => { e.preventDefault(); run(() => startProjectsAction(links, withDemo), () => setLinks("")); }}>
          <label className="min-w-64 flex-1 text-sm font-semibold text-ink">
            Website links, one per line
            <textarea name="links" rows={2} value={links} onChange={(e) => setLinks(e.target.value)} placeholder="example.com" className="field mt-1 resize-y font-normal" />
          </label>
          <button type="submit" className="btn" disabled={pending || !links.trim()}>{!pending ? "Add client" : withDemo ? "Adding..." : "Reading the website..."}</button>
          <label className="flex w-full items-center gap-2 text-sm font-semibold text-ink"><input type="checkbox" name="withDemo" checked={withDemo} onChange={(e) => setWithDemo(e.target.checked)} />Create a demo too</label>
          <p className="w-full text-sm">{withDemo ? "Reads the website, builds a demo and writes the proposal." : "Reads the website and saves the email, phone, social links and details. No demo is built."} Nothing is sent until you press Send.</p>
        </form>
      )}
      {!studio && <p className="mb-5 flex flex-wrap items-center gap-3 border-t-4 border-brand bg-white p-5 text-sm">Adding from a website link and generating demos: <LocalOnly /></p>}
      {notice}
      {studio && paused && (
        <p className="mb-3 text-sm font-semibold text-amber-700">Demo building is paused. <button type="button" className={small} onClick={() => run(() => pauseAction(false))}>Resume</button></p>
      )}
      <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Show">
        {FILTERS.map(([key, text]) => (
          <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(key)}
            className={`border px-3 py-1.5 text-sm font-semibold ${filter === key ? "border-brand bg-brand text-white" : "border-slate2/40 bg-white text-ink hover:border-brand"}`}>
            {text} {key === "all" ? rows.length : rows.filter((r) => r.step.group === key).length}
          </button>
        ))}
      </div>
      <div className={panel}>
        <table className={table}>
          <thead><tr><th>Business</th><th>Email</th><th>Progress</th><th>Next step</th></tr></thead>
          <tbody>
            {shown.length === 0 && <tr><td colSpan={4}>{rows.length ? "Nothing here." : "No leads yet."}</td></tr>}
            {shown.map((r) => (
              <tr key={r.id} className={open === r.id ? "bg-mist" : ""}>
                <td><Link href={`/clients/${r.clientId}`} className="font-semibold text-brand underline">{r.business}</Link>{r.url && <a href={r.url} target="_blank" rel="noreferrer" className="block max-w-56 break-all text-xs underline">{r.url}</a>}</td>
                <td className="break-all">{r.email || <span className="text-amber-700">none yet</span>}{r.phone && <span className="block text-xs">{r.phone}</span>}</td>
                <td>
                  <span className={r.step.group === "problem" ? "font-semibold text-red-700" : "font-semibold text-ink"}>{r.step.label}</span>
                  {r.step.note && <span className="block max-w-72 text-xs text-red-700">{r.step.note}</span>}
                </td>
                <td>
                  {r.step.action === "review" && <button type="button" className={small} onClick={() => setOpen(open === r.id ? undefined : r.id)}>{r.sent ? "View" : "Review & send"}</button>}
                  {r.step.action === "start" && studio && <button type="button" className={small} disabled={pending} onClick={() => run(() => autoStartAction([r.id]))}>{r.status === "FAILED" ? "Retry" : "Create demo"}</button>}
                  {r.step.action === "start" && !studio && <LocalOnly />}
                  {r.step.action === "start" && <Link className="ml-3 text-sm font-semibold text-brand underline" href={`/leads?q=${encodeURIComponent(r.business)}&write=${r.id}`}>Write email</Link>}
                  <button type="button" aria-label={`Delete ${r.business}`} disabled={pending} className="float-right ml-3 border border-red-700 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-700 hover:text-white"
                    onClick={() => confirm(`Delete ${r.business}, with its demos, proposals and email history? Any demo link you sent will stop working. This cannot be undone.`) && run(() => deleteLeadAction(r.clientId))}>Delete</button>
                  {r.step.action === "stop" && studio && <button type="button" className={small} disabled={pending} onClick={() => run(() => buildControlAction("stop", [r.id]))}>Stop</button>}
                  {r.step.action === "write" && <button type="button" className={small} disabled={pending} onClick={() => run(() => writeProposalsAction([r.id]))}>Write proposal</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {reviewing && <Review key={`${reviewing.id}-${reviewing.proposal!.body}`} project={reviewing} mailReady={mailReady} close={() => setOpen(undefined)} onSent={next} />}
    </>
  );
}
