"use client";

import { useRouter } from "next/navigation";
import { useRun } from "@/components/studio/shared";
import { applyAnalysisAction, deleteAnalysisAction, retryAnalysisAction } from "@/lib/analysis-actions";

const btn = "border border-brand px-3 py-1.5 text-xs font-semibold text-brand hover:bg-brand hover:text-white disabled:cursor-not-allowed disabled:opacity-40";

export function DetailActions({ id, studio, done, hasLead }: { id: string; studio: boolean; done: boolean; hasLead: boolean }) {
  const { run, pending, notice } = useRun();
  const router = useRouter();
  return (
    <div>
      {notice}
      <div className="flex flex-wrap gap-2">
        {studio ? <button className={btn} disabled={pending} onClick={() => run(() => retryAnalysisAction([id]), () => router.refresh())}>Run again</button>
          : <button className={btn} disabled title="Websites are analysed on your own computer.">Local Machine Required</button>}
        {done && <button className={btn} disabled={pending} onClick={() => run(() => applyAnalysisAction(id), () => router.refresh())}>{hasLead ? "Update the lead" : "Find the lead"}</button>}
        <button className={btn} disabled={pending} onClick={() => confirm("Remove this analysis? This cannot be undone.") && run(() => deleteAnalysisAction([id]), () => router.push("/analysis?tab=results"))}>Remove</button>
      </div>
    </div>
  );
}
