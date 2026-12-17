"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CheckIcon } from "@/components/icons";
import type { Business } from "./board";
import { Modal } from "./modal";

const STAGES = ["Waiting to start", "Reading the website", "Writing the proposal"];
const busy = (state: string) => state === "Queued" || state === "Analyzing" || state === "Writing";

/** Which stage a business is at; 3 means finished. */
function stageOf(r: Business) {
  if (r.analysis === "Analyzing") return 1;
  if (r.inFlow || r.analysis === "Queued") return 0;
  return busy(r.proposal) ? 2 : 3;
}

/** The steps the analyzer has reported while this popup has been open, newest last. */
function useSteps(step: string) {
  const [seen, setSeen] = useState<string[]>(step ? [step] : []);
  if (step && seen.at(-1) !== step) setSeen([...seen, step]);
  return seen;
}

function One({ row, starting }: { row: Business; starting: boolean }) {
  const steps = useSteps(row.step);
  const failed = !starting && (row.analysis === "Failed" || row.proposal === "Failed");
  const stopped = !starting && (row.analysis === "Stopped" || row.proposal === "Stopped");
  const at = starting ? 0 : stageOf(row);
  const finished = at === 3 && !failed && !stopped;
  return (
    <li className="border-b border-mist py-3 last:border-0">
      <p className="font-semibold text-ink">{row.name}</p>
      <p className="mb-2 break-all text-xs">{row.url}</p>
      {failed || stopped ? (
        <p className="border-l-4 border-red-700 pl-3 text-sm font-semibold text-red-700">{stopped ? "Stopped." : row.error || "The website could not be analyzed."}</p>
      ) : (
        <ol className="grid gap-1 text-sm">
          {STAGES.map((label, i) => (
            <li key={label} aria-current={i === at ? "step" : undefined} className={`flex items-center gap-2 ${i === at ? "font-semibold text-brand" : i < at ? "text-ink" : "text-slate2"}`}>
              <span className="inline-flex size-4 items-center justify-center">
                {i < at ? <CheckIcon /> : i === at ? <span className="size-3.5 animate-spin rounded-full border-2 border-brand border-t-transparent motion-reduce:animate-none" /> : <span className="size-1.5 rounded-full bg-slate2" />}
              </span>
              {label}
            </li>
          ))}
        </ol>
      )}
      {at === 1 && steps.length > 0 && (
        <ul aria-live="polite" className="mt-2 bg-ink px-3 py-2 font-mono text-xs text-white">
          {steps.slice(-5).map((s, i, all) => <li key={`${i} ${s}`} className={i === all.length - 1 ? "" : "opacity-60"}>&gt; {s}</li>)}
        </ul>
      )}
      {finished && (
        <p className="mt-2 border-l-4 border-emerald-600 pl-3 text-sm font-semibold text-ink">
          Done: {row.email ? "email found" : "no email found"}, {row.phone ? "phone found" : "no phone found"}, {row.findings.length} problem{row.findings.length === 1 ? "" : "s"} noted. The eye icon shows the results.
        </p>
      )}
    </li>
  );
}

/** What is happening to the websites just sent for analysis. Closing it does not stop anything. */
export function Progress({ rows, starting, workerOn, onClose }: { rows: Business[]; starting: boolean; workerOn: boolean; onClose: () => void }) {
  const router = useRouter();
  const running = starting || rows.some((r) => stageOf(r) < 3);
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => router.refresh(), 1500);
    return () => clearInterval(timer);
  }, [running, router]);
  return (
    <Modal light title={running ? "Analyzing" : "Analysis finished"} onClose={onClose}>
      {!workerOn && running && <p className="mb-2 border-l-4 border-amber-700 pl-3 text-sm font-semibold text-amber-700">The worker is not running, so nothing will start. Run npm run dev.</p>}
      <ul>{rows.map((r) => <One key={r.key} row={r} starting={starting} />)}</ul>
      {running && <p className="mt-3 text-xs">You can close this; the work carries on.</p>}
    </Modal>
  );
}
