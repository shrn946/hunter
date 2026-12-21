"use client";

import { useRun } from "@/components/studio/shared";
import { setClaudeApiAction, setClaudeModelAction, setEmailModelAction } from "@/lib/claude-actions";

type Props = { api: boolean; model: string; emailModel: string; models: Record<string, string>; hasKey: boolean; online: boolean };

export function ClaudeSettings({ api, model, emailModel, models, hasKey, online }: Props) {
  const { run, pending, notice } = useRun();
  const withCurrent = (id: string) => (id in models ? models : { ...models, [id]: id });
  const emailList = withCurrent(emailModel);
  const demoList = withCurrent(model);
  return (
    <div className="grid gap-4 border-t-4 border-brand bg-white p-5">
      {notice}
      {online ? (
        <p className="text-sm"><span className="font-semibold text-ink">Emails are written with the Claude API.</span> This site has no Claude CLI, so it always uses the API key (under API keys below). Websites are read here too, without Claude.</p>
      ) : (
        <label className="flex items-start gap-3">
          <input type="checkbox" role="switch" className="mt-1 size-5" checked={api} disabled={pending || (!api && !hasKey)} onChange={(e) => run(() => setClaudeApiAction(e.target.checked))} />
          <span><span className="block text-sm font-semibold text-ink">Use the Claude API for other email drafts</span><span className="block text-sm">Analyze on Clients always uses the API for drafts. For other drafts, turn this on to use the API or off to use the Claude CLI. Demos always use the CLI.</span></span>
        </label>
      )}
      {!hasKey && (online || !api) && <p className="border-l-4 border-amber-700 pl-3 text-sm text-amber-700">{online ? "No API key yet: emails cannot be written until you add the Claude API key under API keys below." : "No API key yet: add the Claude API key under API keys below to use the API."}</p>}
      <fieldset>
        <legend className="mb-1 text-sm font-semibold text-ink">Model for writing emails</legend>
        <div role="tablist" aria-label="Model for writing emails" className="flex flex-wrap gap-2">
          {Object.entries(emailList).map(([id, name]) => (
            <button key={id} type="button" role="tab" aria-selected={emailModel === id} disabled={pending} onClick={() => emailModel !== id && run(() => setEmailModelAction(id))} title={id}
              className={`border px-3 py-1.5 text-xs font-semibold disabled:opacity-60 ${emailModel === id ? "border-brand bg-brand text-white" : "border-slate2/50 bg-white text-ink hover:border-brand"}`}>{name}</button>
          ))}
        </div>
        <p className="mt-1 text-xs">Used by Analyze on Clients and Leads, and for follow-ups. The Analyze popup no longer asks for it.</p>
      </fieldset>
      {!online && (
        <label className="block text-sm font-semibold text-ink">Model for building demos
          <select value={model} disabled={pending} onChange={(e) => run(() => setClaudeModelAction(e.target.value))} className="field mt-1 max-w-md font-normal">
            {Object.entries(demoList).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>
        </label>
      )}
      <p className="text-sm">A faster model (Haiku or Sonnet) costs less per email; a larger one writes more carefully.</p>
    </div>
  );
}
