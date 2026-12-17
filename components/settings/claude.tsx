"use client";

import { useRun } from "@/components/studio/shared";
import { setClaudeApiAction, setClaudeModelAction } from "@/lib/claude-actions";

type Props = { api: boolean; model: string; models: Record<string, string>; hasKey: boolean };

export function ClaudeSettings({ api, model, models, hasKey }: Props) {
  const { run, pending, notice } = useRun();
  const list = model in models ? models : { ...models, [model]: model };
  return (
    <div className="grid gap-4 border-t-4 border-brand bg-white p-5">
      {notice}
      <label className="flex items-start gap-3">
        <input type="checkbox" role="switch" className="mt-1 size-5" checked={api} disabled={pending || (!api && !hasKey)} onChange={(e) => run(() => setClaudeApiAction(e.target.checked))} />
        <span><span className="block text-sm font-semibold text-ink">Use the Claude API</span><span className="block text-sm">Off: your computer uses the Claude CLI, and the live site cannot write emails or build demos. On: both use the API key, billed to your API account.</span></span>
      </label>
      {!hasKey && <p className="border-l-4 border-amber-700 pl-3 text-sm text-amber-700">No API key yet: add the Claude API key under API keys below.</p>}
      <label className="block text-sm font-semibold text-ink">Claude model
        <select value={model} disabled={pending} onChange={(e) => run(() => setClaudeModelAction(e.target.value))} className="field mt-1 max-w-md font-normal">
          {Object.entries(list).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select>
      </label>
      <p className="text-sm">Used to write emails (proposals) and to build demos.</p>
    </div>
  );
}
