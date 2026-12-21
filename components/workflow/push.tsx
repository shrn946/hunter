"use client";

import { useEffect, useState } from "react";
import { pushStartAction, pushStatusAction, pushSummaryAction } from "@/lib/publish-actions";
import type { PushState, Summary } from "@/lib/publish";

const mark = { waiting: "○", running: "…", done: "✓", failed: "✗", skipped: "–" } as const;

export function PushChanges() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [state, setState] = useState<PushState | null>(null);
  const [message, setMessage] = useState("");
  const [asked, setAsked] = useState(false);
  const [error, setError] = useState("");

  const look = (fresh = false) => pushSummaryAction(fresh).then(setSummary).catch(() => setError("Could not read the summary."));
  useEffect(() => { void look(); void pushStatusAction().then(setState); }, []);
  useEffect(() => {
    if (!state?.running) return;
    const t = setInterval(() => void pushStatusAction().then((s) => { setState(s); if (s && !s.running) void look(true); }), 2000);
    return () => clearInterval(t);
  }, [state?.running]);

  if (!summary) return error ? <p className="text-sm font-semibold text-red-700">{error}</p> : null;
  const running = !!state?.running;
  const problem = !summary.token ? "HOSTINGER_API_TOKEN is not set in .env." : summary.blocked.length ? `Secret files are in the changes: ${summary.blocked.join(", ")}` : summary.branch !== "main" ? `You are on branch ${summary.branch}.` : "";

  return (
    <div className="border-t-4 border-brand bg-white px-4 py-4">
      <div className="flex flex-wrap items-center gap-4">
        <h2 className="font-display text-2xl font-bold uppercase text-ink">Push Changes</h2>
        <button className="btn" disabled={running || !!problem} onClick={() => { setAsked(true); void look(true); }}>Push Changes to GitHub and Hostinger</button>
        <span className="text-sm">Nothing is pushed until you confirm below.</span>
      </div>

      {asked && !running && (
        <div className="mt-4 border border-ink/20 p-4 text-sm">
          <p className="font-semibold text-ink">This will:</p>
          <ul className="mt-1 list-disc pl-5">
            <li>Commit {summary.files.length} changed file{summary.files.length === 1 ? "" : "s"} and push {summary.ahead ? `${summary.ahead} earlier commit${summary.ahead === 1 ? "" : "s"} and ` : ""}them to GitHub (branch {summary.branch}).</li>
            <li>Upload the code to Hostinger and rebuild studio.nyxens.com (about 3 minutes).</li>
            <li>{summary.sharedData ? `Data needs no copying: this computer and the live site use one database (${summary.clients} clients, ${summary.analyzed} analyzed, ${summary.demos} demos built).` : "This computer uses its own database; copy data from the Leads page first."}</li>
          </ul>
          {summary.files.length > 0 && (
            <details className="mt-2"><summary className="cursor-pointer font-semibold">Changed files</summary>
              <ul className="mt-1 max-h-48 overflow-auto font-mono text-xs">{summary.files.map((f) => <li key={f.path}>{f.status} {f.path}</li>)}</ul>
            </details>
          )}
          <p className="mt-2">Saved data, <code>raw/</code>, <code>.env</code> and keys are never pushed.</p>
          {problem && <p className="mt-2 font-semibold text-red-700">{problem}</p>}
          <label className="mt-3 block font-semibold text-ink">Short note about the change (optional)
            <input value={message} onChange={(e) => setMessage(e.target.value)} maxLength={200} className="mt-1 block w-full max-w-xl border border-ink/30 px-2 py-1 font-normal" placeholder="Update from Client Hunter" />
          </label>
          <div className="mt-3 flex gap-3">
            <button className="btn" disabled={!!problem} onClick={() => { setAsked(false); void pushStartAction(message).then((r) => { if (r.ok) void pushStatusAction().then(setState); else setError(r.message); }); }}>Yes, push now</button>
            <button className="underline" onClick={() => setAsked(false)}>Cancel</button>
          </div>
        </div>
      )}
      {problem && !asked && <p className="mt-2 text-sm font-semibold text-amber-700">{problem}</p>}
      {error && <p className="mt-2 text-sm font-semibold text-red-700">{error}</p>}

      {state && (
        <div className="mt-4 text-sm" role="status">
          <ul>
            {state.steps.map((s) => (
              <li key={s.name} className={s.state === "failed" ? "font-semibold text-red-700" : s.state === "done" ? "text-ink" : "text-ink/60"}>
                {mark[s.state]} {s.name}{s.note ? `: ${s.note}` : ""}
              </li>
            ))}
          </ul>
          <p className={`mt-2 font-semibold ${state.done ? (state.ok ? "text-ink" : "text-red-700") : "text-ink"}`}>{state.message}</p>
        </div>
      )}
    </div>
  );
}
