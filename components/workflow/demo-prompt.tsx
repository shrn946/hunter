"use client";

import { useRef, useState } from "react";
import { PromptBox } from "@/components/studio/prompt-box";
import { useRun } from "@/components/studio/shared";
import { DESIGN_SKILLS, TYPES, type DemoType } from "@/lib/demo-options";
import { FEATURE_GROUPS, FEATURES, LAYOUT_LIBS, LAYOUTS, LIB_STYLE, MOTION_STYLES, type DesignChoices, type Lib } from "@/lib/demo-design";
import { MODELS } from "@/lib/models";
import type { Template } from "@/lib/editor-actions";
import { buildDemoAction, saveDemoSettingsAction, previewPromptAction, stopRowsAction, importTerminalDemoAction } from "@/lib/flow-actions";
import type { Business } from "./board";

const short = (model: string) => model.split("-")[1];
const MOTION_LIBS: Record<string, Lib> = { gsap: "GSAP", "framer-motion": "Motion", lenis: "Lenis", splittype: "SplitType", lottie: "Lottie", rive: "Rive", swiper: "Swiper", autoanimate: "AutoAnimate", css: "CSS" };

/** Small coloured tags for the library an option is built with. */
function LibBadges({ libs }: { libs: Lib[] }) {
  return (
    <span className="ml-1.5 inline-flex flex-wrap gap-1 align-middle">
      {libs.map((l) => <span key={l} className={`border px-1.5 text-[10px] font-semibold uppercase tracking-wide ${LIB_STYLE[l]}`}>{l}</span>)}
    </span>
  );
}

const toggle = (list: string[], value: string) => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);
/** A prompt that does not end with sentence punctuation was probably cut off where it was written. */
const looksCutOff = (text: string) => !!text.trim() && !/[.!?:)"'`>\]}]$/.test(text.trim());

/** The prompt screen for one business: choose, write, generate. */
export function DemoPrompt({ row, skills, templates }: { row: Business; skills: string[]; templates: Template[] }) {
  const { run, pending, notice } = useRun();
  const [type, setType] = useState<DemoType>(row.options?.type ?? "home");
  // No design skill is ticked unless you chose one before.
  const [skill, setSkill] = useState(row.options?.skill ?? "");
  const [model, setModel] = useState<string>(row.options?.model ?? "");
  const [prompt, setPrompt] = useState(row.prompt);
  const [fresh, setFresh] = useState(true);
  const [design, setDesign] = useState<DesignChoices>(row.options?.design ?? { layouts: [], motion: [], features: [] });
  const [full, setFull] = useState(""); // the full prompt, once shown
  const [edited, setEdited] = useState(false);
  const [terminalSlug, setTerminalSlug] = useState("");
  const stopAsked = useRef(false);
  const building = row.demo === "Queued" || row.demo === "Building";
  const exists = row.hasPage;
  const change = exists && !fresh;
  const base = { key: row.key, type, skill, model, prompt, fresh: exists ? fresh : true, design };
  const set = (patch: Partial<DesignChoices>) => { setDesign({ ...design, ...patch }); if (!edited) setFull(""); };
  const blocked = pending || building || (change && !prompt.trim());

  const generate = (terminal: boolean) => {
    stopAsked.current = false;
    run(async () => {
      const r = await buildDemoAction({ ...base, terminal, editedPrompt: edited ? full : undefined });
      if (stopAsked.current) return { ok: true, message: "Stopped. Nothing was generated." };
      if (r.terminal && r.slug) setTerminalSlug(r.slug);
      return r;
    });
  };

  return (
    <div>
      {notice}
      <div>
        <p className="mb-5 break-all text-sm">Client website: <a href={row.url} target="_blank" rel="noreferrer" className="font-semibold underline">{row.url}</a></p>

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
              <option value="">No design skill</option>
              {skills.map((s) => <option key={s} value={s}>{DESIGN_SKILLS[s]}</option>)}
            </select>
          </label>
          <label className="block text-sm font-semibold text-ink">Model
            <select value={model} onChange={(e) => setModel(e.target.value)} className="field mt-1 font-normal">
              <option value="">As set in Settings</option>
              {Object.entries(MODELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
        </div>

        <details className="mb-4 border border-slate2/40 bg-white px-4 py-3">
          <summary className="cursor-pointer text-sm font-semibold text-ink">Layout, motion and features{design.layouts.length + design.motion.length + design.features.length ? ` (${design.layouts.length + design.motion.length + design.features.length} chosen)` : " (optional)"}</summary>
          <div className="mt-3 grid gap-5">
            <fieldset>
              <legend className="mb-1 text-sm font-semibold text-ink">Layouts</legend>
              <div className="grid gap-1.5 sm:grid-cols-2">
                {LAYOUTS.map((l) => (
                  <label key={l.value} className="flex items-start gap-2 text-sm">
                    <input type="checkbox" className="mt-1" checked={design.layouts.includes(l.value)} onChange={() => set({ layouts: toggle(design.layouts, l.value) })} />
                    <span><span className="font-medium">{l.label}</span><LibBadges libs={LAYOUT_LIBS[l.value] ?? ["CSS"]} /><span className="block text-xs text-slate2">{l.hint}</span></span>
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend className="mb-1 text-sm font-semibold text-ink">Motion and libraries</legend>
              <div className="grid gap-1.5 sm:grid-cols-2">
                {MOTION_STYLES.map((m) => (
                  <label key={m.value} className="flex items-start gap-2 text-sm">
                    <input type="checkbox" className="mt-1" checked={design.motion.includes(m.value)} onChange={() => set({ motion: toggle(design.motion, m.value) })} />
                    <span><span className="font-medium">{m.label}</span>{MOTION_LIBS[m.value] && <LibBadges libs={[MOTION_LIBS[m.value]]} />}<span className="block text-xs text-slate2">{m.hint}</span></span>
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend className="mb-1 text-sm font-semibold text-ink">Extra features</legend>
              {FEATURE_GROUPS.map((group) => (
                <div key={group} className="mb-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate2">{group}</p>
                  <div className="grid gap-1 sm:grid-cols-2">
                    {FEATURES.filter((f) => f.group === group).map((f) => (
                      <label key={f.value} className="flex items-start gap-2 text-sm">
                        <input type="checkbox" className="mt-1" checked={design.features.includes(f.value)} onChange={() => set({ features: toggle(design.features, f.value) })} />
                        <span>{f.label}<LibBadges libs={f.libs} /></span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </fieldset>
          </div>
        </details>

        {exists && (
          <label className="mb-4 flex items-center gap-2 text-sm font-semibold text-ink">
            <input type="checkbox" checked={fresh} onChange={(e) => setFresh(e.target.checked)} />
            Start again from the website (untick to change the demo you have)
          </label>
        )}

        <PromptBox value={prompt} onChange={(v) => { setPrompt(v); if (!edited) setFull(""); }} templates={templates} label={change ? "What to change" : "Your instructions (optional)"} />

        <div className="mt-4 border border-slate2/40 bg-white px-4 py-3">
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" className="underline text-sm font-semibold text-brand" disabled={pending}
              onClick={() => run(async () => { const r = await previewPromptAction({ ...base, terminal: true }); if (r.ok && r.prompt) { setFull(r.prompt); setEdited(false); } return r; })}>
              {full ? "Build the prompt again" : "Show and edit the full prompt"}
            </button>
            {full && edited && <button type="button" className="text-sm underline" onClick={() => { setFull(""); setEdited(false); }}>Use the generated prompt again</button>}
          </div>
          {full && (
            <>
              <textarea value={full} onChange={(e) => { setFull(e.target.value); setEdited(true); }} rows={14} spellCheck={false} aria-label="Full prompt" className="field mt-2 font-mono text-xs" />
              <p className="mt-1 text-xs text-slate2">{edited ? "Your edited prompt is saved as redesign.prompt.md and run exactly as written. The choices above are ignored." : "Edit it if you like; an edited prompt is run exactly as written."}</p>
              {edited && looksCutOff(full) && <p role="alert" className="mt-1 border-l-4 border-amber-500 bg-amber-50 px-3 py-1.5 text-xs text-amber-800">This prompt ends in the middle of a sentence, so it may be cut off. ChatGPT stops long answers part way: ask it to continue, then paste the rest at the end of this box.</p>}
            </>
          )}
        </div>

        <pre className="mt-4 overflow-x-auto bg-ink px-4 py-3 font-mono text-sm text-white">
          {`> demo --type ${type} --skill ${skill || "none"} --model ${model ? short(model) : "settings"}${change ? " --change" : ""}${edited ? " --edited-prompt" : ""}\n`}
          {building ? (row.demo === "Building" ? "Claude is building the page..." : "Waiting for the worker...") : row.demo === "Failed" ? `Failed: ${row.demoError}` : exists ? "Ready. The last demo is built." : "Ready."}
        </pre>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button type="button" className="border border-slate2/50 px-4 py-2 text-sm font-semibold text-ink hover:border-brand disabled:opacity-50" disabled={pending}
            title="Keep these choices for this business without building a demo." onClick={() => run(() => saveDemoSettingsAction({ ...base, terminal: false, editedPrompt: edited ? full : undefined }))}>
            Save settings
          </button>
          <button type="button" className="btn" disabled={blocked} title="Opens Claude in a new terminal window with shell and browser tools (Windows)." onClick={() => generate(true)}>
            {pending ? "Preparing..." : "Generate in terminal"}
          </button>
          <button type="button" disabled={blocked} onClick={() => generate(false)}
            className="border border-brand px-4 py-2 text-sm font-semibold text-brand hover:bg-brand hover:text-white disabled:opacity-50">
            {building ? "Building..." : exists ? "Generate again here" : "Generate here"}
          </button>
          {(pending || building) && (
            <button type="button" className="border border-red-700 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-700 hover:text-white"
              onClick={() => { stopAsked.current = true; void stopRowsAction([row.key]); }}>Stop</button>
          )}
          {exists && row.demoUrl && <a href={row.demoUrl} target="_blank" rel="noreferrer" className="text-sm font-semibold text-brand underline">Open demo</a>}
        </div>

        {terminalSlug && (
          <p role="status" className="mt-3 border-l-4 border-accent bg-white px-4 py-3 text-sm">
            Claude is running in a terminal window for <strong>demos/{terminalSlug}</strong>. Approve its steps there. When it says it has finished, open{" "}
            <a className="font-semibold underline" href={`/demo/${terminalSlug}`} target="_blank" rel="noreferrer">/demo/{terminalSlug}</a>, then{" "}
            <button type="button" className="font-semibold underline" disabled={pending} onClick={() => run(() => importTerminalDemoAction(row.key))}>use the terminal result</button> as this client&apos;s demo.
          </p>
        )}
        <p className="mt-2 text-sm">{row.published ? "This demo is public: a new version replaces what visitors see." : "The demo stays on this computer until you press Publish on the list."}</p>
      </div>
    </div>
  );
}
