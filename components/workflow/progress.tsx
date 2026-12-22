"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CheckIcon } from "@/components/icons";
import { liveProgressAction, type Live, type LiveReply } from "@/lib/progress-actions";
import type { Business } from "./board";
import { Modal } from "./modal";

/** Which stage a business is at; 3 means finished. */
function useSteps(step: string) {
  const [seen, setSeen] = useState<string[]>(step ? [step] : []);
  if (step && seen.at(-1) !== step) setSeen([...seen, step]);
  return seen;
}

function One({ row, live, info, draft, starting }: { row: Business; live?: Live; info?: LiveReply; draft: boolean; starting: boolean }) {
  const at = starting || !live ? 0 : live.stage;
  const steps = useSteps(live?.step ?? "");
  const failed = !!live?.error;
  const stopped = !!live?.stopped;
  const finished = at === 3 && !failed && !stopped;
  const reader = info ? (info.tinyfish ? "TinyFish Fetch API" : "our own download (no TinyFish key)") : "";
  const stages = [
    { label: "Waiting to start", api: "" },
    { label: "Reading the website", api: reader },
    { label: "Drafting email", api: info ? `Claude API, ${info.model}` : "Claude API" },
  ].slice(0, draft ? 3 : 2);
  return (
    <li className="border-b border-mist py-3 last:border-0">
      <p className="font-semibold text-ink">{row.name}</p>
      <p className="mb-2 break-all text-xs">{row.url}</p>
      {failed || stopped ? (
        <p className="border-l-4 border-red-700 pl-3 text-sm font-semibold text-red-700">{stopped ? "Stopped." : live?.error}</p>
      ) : (
        <ol className="grid gap-1 text-sm">
          {stages.map((s, i) => (
            <li key={s.label} aria-current={i === at ? "step" : undefined} className={`flex flex-wrap items-center gap-2 ${i === at ? "font-semibold text-brand" : i < at ? "text-ink" : "text-slate2"}`}>
              <span className="inline-flex size-4 items-center justify-center">
                {i < at ? <CheckIcon /> : i === at ? <span className="size-3.5 animate-spin rounded-full border-2 border-brand border-t-transparent motion-reduce:animate-none" /> : <span className="size-1.5 rounded-full bg-slate2" />}
              </span>
              {s.label}
              {s.api && <span className="border border-slate2/40 bg-mist px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted">{s.api}</span>}
            </li>
          ))}
        </ol>
      )}
      {at === 1 && steps.length > 0 && (
        <ul aria-live="polite" className="mt-2 bg-ink px-3 py-2 font-mono text-xs text-white">
          {steps.slice(-5).map((s, i, all) => <li key={`${i} ${s}`} className={i === all.length - 1 ? "" : "opacity-60"}>&gt; {s}</li>)}
        </ul>
      )}
      {finished && live && (
        <p className="mt-2 border-l-4 border-emerald-600 pl-3 text-sm font-semibold text-ink">
          Done: {live.email ? "email found" : "no email found"}, {live.phone ? "phone found" : "no phone found"}, {live.problems} problem{live.problems === 1 ? "" : "s"} noted. The eye icon shows the results.
        </p>
      )}
    </li>
  );
}

/** What is happening to the websites just sent for analysis. Closing it does not stop anything. */
export function Progress({ rows, starting, workerOn, onClose, draft }: { draft: boolean; rows: Business[]; starting: boolean; workerOn: boolean; onClose: () => void }) {
  const router = useRouter();
  const since = useRef(Date.now());
  const [reply, setReply] = useState<LiveReply>();
  const urls = rows.map((r) => r.url).join("\n");
  const byUrl = new Map((reply?.items ?? []).map((i) => [i.url, i]));
  const running = starting || !reply || rows.some((r) => (byUrl.get(r.url)?.stage ?? 0) < 3);
  useEffect(() => {
    if (starting) return;
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      const next = await liveProgressAction(urls.split("\n"), Date.now() - since.current, draft).catch(() => null);
      if (stop) return;
      if (next) {
        setReply(next);
        if (next.items.every((i) => i.stage === 3)) return void router.refresh();
      }
      timer = setTimeout(tick, 1500);
    };
    void tick();
    return () => { stop = true; clearTimeout(timer); };
  }, [starting, urls, draft, router]);
  return (
    <Modal light title={running ? "Analyzing" : "Analysis finished"} onClose={onClose}>
      {!workerOn && running && <p className="mb-2 border-l-4 border-amber-700 pl-3 text-sm font-semibold text-amber-700">The worker is not running, so nothing will start. Run npm run dev.</p>}
      <ul>{rows.map((r) => <One key={r.key} row={r} live={byUrl.get(r.url)} info={reply} draft={draft} starting={starting} />)}</ul>
      {running && <p className="mt-3 text-xs">You can close this; the work carries on.</p>}
    </Modal>
  );
}
