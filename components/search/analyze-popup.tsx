"use client";

// "Analyze websites" for one record on the Search page: the same popup and progress as the Clients page.
import Link from "next/link";
import { useState } from "react";
import { useRun } from "@/components/studio/shared";
import { Modal } from "@/components/workflow/modal";
import { Progress } from "@/components/workflow/progress";
import type { Business } from "@/components/workflow/board";
import { ServiceSelect } from "@/components/workflow/service-select";
import { analyzeRowsAction } from "@/lib/flow-actions";
import { saveAnalyzeSettingsAction } from "@/lib/service-actions";

export type AnalyzeSetup = { models: Record<string, string>; services: string[]; emailModel: string; keySource: string; workerOn: boolean };
type Target = { key: string; name: string; url: string };

export function AnalyzePopup({ target, setup, onClose }: { target: Target; setup: AnalyzeSetup; onClose: () => void }) {
  const { run, pending, notice } = useRun();
  const { models, emailModel, keySource, workerOn } = setup;
  const [draft, setDraft] = useState(!!keySource);
  const [picked, setPicked] = useState(setup.services);
  const [watching, setWatching] = useState(false);
  if (watching) return <Progress draft={draft} rows={[target as unknown as Business]} starting={false} workerOn={workerOn} onClose={onClose} />;
  return (
    <Modal light title="Analyze websites" onClose={onClose}>
      <p className="mb-4 break-words font-semibold text-ink">{target.name}</p>
      <label className="flex items-start gap-3 border border-mist p-3 text-sm">
        <input type="checkbox" className="mt-1" checked={draft && !!keySource} disabled={!keySource || pending} onChange={(e) => setDraft(e.target.checked)} />
        <span>
          <strong className="block text-ink">Write the emails with the Claude API</strong>
          {keySource ? <>After the analysis, Claude writes a separate email for each service you tick, and a general one. They appear in the email popup. API usage is billed to your account. Nothing is sent.</> : "No Claude API key yet, so only the website will be analyzed. Add a key in Settings to draft the emails too."}
        </span>
      </label>
      {draft && keySource && <p className="mt-3 text-sm">Model for the emails: <strong className="text-ink">{models[emailModel] ?? emailModel}</strong>. <Link href="/settings" className="text-brand underline">Change it in Settings</Link>.</p>}
      <ServiceSelect chosen={picked} onChange={setPicked} />
      <p className="my-4 text-sm">{keySource && (keySource === "saved in Settings" ? "Claude key saved in shared settings. " : "Claude key " + keySource + ". ")}<Link href="/settings" className="text-brand underline">Claude settings</Link></p>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="border border-slate2/50 px-4 py-2 text-sm font-semibold text-ink hover:border-brand disabled:opacity-50" disabled={pending || !keySource} title="Keep the services for next time." onClick={() => run(() => saveAnalyzeSettingsAction(emailModel, picked))}>Save settings</button>
        <button className="btn" disabled={pending || (draft && !keySource)} onClick={() => run(async () => {
          if (draft && keySource) await saveAnalyzeSettingsAction(emailModel, picked);
          return analyzeRowsAction([target.key], draft ? "api" : "skip");
        }, () => setWatching(true))}>Analyze</button>
      </div>
      {notice}
    </Modal>
  );
}
