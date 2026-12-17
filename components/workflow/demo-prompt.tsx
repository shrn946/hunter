"use client";

import { useState } from "react";
import { PromptBox } from "@/components/studio/prompt-box";
import { useRun } from "@/components/studio/shared";
import { DESIGN_SKILLS, TYPES, type DemoType } from "@/lib/demo-options";
import { MODELS } from "@/lib/models";
import type { Template } from "@/lib/editor-actions";
import { buildDemoAction } from "@/lib/flow-actions";
import type { Business } from "./board";

const short = (model: string) => model.split("-")[1];

/** The prompt screen for one business: choose, write, generate. */
export function DemoPrompt({ row, skills, templates }: { row: Business; skills: string[]; templates: Template[] }) {
  const { run, pending, notice } = useRun();
  const [type, setType] = useState<DemoType>(row.options?.type ?? "home");
  const [skill, setSkill] = useState(row.options?.skill ?? (skills[0] ?? ""));
  const [model, setModel] = useState<string>(row.options?.model ?? "");
  const [prompt, setPrompt] = useState(row.prompt);
  const [fresh, setFresh] = useState(true);
  const building = row.demo === "Queued" || row.demo === "Building";
  const exists = row.hasPage;

  return (
    <div>
      {notice}
      <div>
        <p className="mb-5 break-all text-sm"><a href={row.url} target="_blank" rel="noreferrer" className="underline">{row.url}</a></p>

        <fieldset className="mb-4">
          <legend className="mb-1 text-sm font-semibold text-ink">What to build</legend>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(TYPES) as DemoType[]).map((t) => (
              <button key={t} type="button" aria-pressed={type === t} onClick={() => setType(t)}
                className={`border px-4 py-2 text-sm font-semibold ${type === t ? "border-brand bg-brand text-white" : "border-slate2/50 bg-white text-ink hover:border-brand"}`}>
                {TYPES[t]}
              </button>
            ))}
          </div>
        </fieldset>

        <div className="mb-4 grid gap-4 md:grid-cols-2">
          <label className="block text-sm font-semibold text-ink">Design skill
            <select value={skill} onChange={(e) => setSkill(e.target.value)} className="field mt-1 font-normal">
              {skills.map((s) => <option key={s} value={s}>{DESIGN_SKILLS[s]}</option>)}
              <option value="">No design skill</option>
            </select>
          </label>
          <label className="block text-sm font-semibold text-ink">Model
            <select value={model} onChange={(e) => setModel(e.target.value)} className="field mt-1 font-normal">
              <option value="">As set in Settings</option>
              {Object.entries(MODELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
        </div>

        {exists && (
          <label className="mb-4 flex items-center gap-2 text-sm font-semibold text-ink">
            <input type="checkbox" checked={fresh} onChange={(e) => setFresh(e.target.checked)} />
            Start again from the website (untick to change the demo you have)
          </label>
        )}

        <PromptBox value={prompt} onChange={setPrompt} templates={templates} label={exists && !fresh ? "What to change" : "Your instructions (optional)"} />

        <pre className="mt-4 overflow-x-auto bg-ink px-4 py-3 font-mono text-sm text-white">
          {`> demo --type ${type} --skill ${skill || "none"} --model ${model ? short(model) : "settings"}${exists && !fresh ? " --change" : ""}\n`}
          {building ? (row.demo === "Building" ? "Claude is building the page..." : "Waiting for the worker...") : row.demo === "Failed" ? `Failed: ${row.demoError}` : exists ? "Ready. The last demo is built." : "Ready."}
        </pre>

        <div className="mt-4 flex flex-wrap items-center gap-4">
          <button type="button" className="btn" disabled={pending || building || (exists && !fresh && !prompt.trim())}
            onClick={() => run(() => buildDemoAction({ key: row.key, type, skill, model, prompt, fresh: exists ? fresh : true }))}>
            {building ? "Building..." : exists ? "Generate again" : "Generate demo"}
          </button>
          {exists && row.demoUrl && <a href={row.demoUrl} target="_blank" rel="noreferrer" className="text-sm font-semibold text-brand underline">Open demo</a>}
          <span className="text-sm">{row.published ? "This demo is public: a new version replaces what visitors see." : "The demo stays on this computer until you press Publish on the list."}</span>
        </div>
      </div>
    </div>
  );
}
