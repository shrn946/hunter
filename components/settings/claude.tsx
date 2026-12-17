"use client";

import { useRun } from "@/components/studio/shared";
import { setClaudeApiAction, setClaudeModelAction } from "@/lib/claude-actions";

type Props = { api: boolean; model: string; models: Record<string, string>; hasKey: boolean; local: boolean };

export function ClaudeSettings({ api, model, models, hasKey, local }: Props) {
  const { run, pending, notice } = useRun();
  const list = model in models ? models : { ...models, [model]: model };
  return (
    <div className="grid gap-4 border-t-4 border-brand bg-white p-5">
      {notice}
      <label className="flex items-start gap-3">
        <input type="checkbox" role="switch" className="mt-1 size-5" checked={api} disabled={pending || (!api && !hasKey)} onChange={(e) => run(() => setClaudeApiAction(e.target.checked))} />
        <span><span className="block text-sm font-semibold text-ink">Use the Claude API</span><span className="block text-sm">Off: Claude on your own computer does the work. On: the API does it, on the live site too, and each use is billed to your API account.</span></span>
      </label>
      {!hasKey && <p className="border-l-4 border-amber-700 pl-3 text-sm text-amber-700">{local ? "No API key on this computer: add the Claude API key under API keys below." : "No API key on this site: add ANTHROPIC_API_KEY to the environment variables of the site in your hosting panel, then redeploy."}</p>}
      <label className="block text-sm font-semibold text-ink">Claude model
        <select value={model} disabled={pending} onChange={(e) => run(() => setClaudeModelAction(e.target.value))} className="field mt-1 max-w-md font-normal">
          {Object.entries(list).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select>
      </label>
      <p className="text-sm">Used for website analysis, proposals and demos.</p>
    </div>
  );
}
