"use client";

import { deleteTemplateAction, saveTemplateAction, type Template } from "@/lib/editor-actions";
import { useRun } from "./shared";
import { small } from "./styles";

const OPTIONS: Record<string, Record<string, string>> = {
  Style: {
    "Modern minimal": "Style: modern and minimal, lots of space.",
    "Bold": "Style: bold, large headings, strong colour.",
    "Premium": "Style: elegant and premium, restrained colour.",
    "Warm local": "Style: warm and friendly, for a local business.",
    "Dark": "Style: dark background with bright accents.",
  },
  Colour: {
    "Their brand colours": "Colours: keep the brand colours from their current site.",
    "Blue and white": "Colours: blue and white.",
    "Green and cream": "Colours: deep green and cream.",
    "Black and gold": "Colours: black and gold.",
  },
  Include: {
    "Hero with call button": "Include a hero section with a clear call button.",
    "Services": "Include a services section.",
    "About": "Include an about section.",
    "Gallery": "Include an image gallery.",
    "Reviews": "Include reviews, only if real ones are in the material.",
    "FAQ": "Include a short FAQ.",
    "Contact and hours": "Include contact details and opening hours.",
    "Gentle motion": "Add gentle scroll animations.",
  },
};

export function PromptBox({ value, onChange, templates, label, name }: { value: string; onChange: (v: string) => void; templates: Template[]; label: string; name?: string }) {
  const { run, pending, notice } = useRun();
  const lines = value.split("\n");
  const toggle = (line: string) =>
    onChange(lines.includes(line) ? lines.filter((l) => l !== line).join("\n") : [value.trimEnd(), line].filter(Boolean).join("\n"));

  return (
    <div className="border border-slate2/40 bg-mist p-4">
      {notice}
      {Object.entries(OPTIONS).map(([group, options]) => (
        <div key={group} className="mb-2 flex flex-wrap items-center gap-2">
          <span className="w-16 text-xs font-semibold uppercase text-ink">{group}</span>
          {Object.entries(options).map(([text, line]) => (
            <button key={text} type="button" aria-pressed={lines.includes(line)} onClick={() => toggle(line)}
              className={`border px-3 py-1 text-xs font-semibold ${lines.includes(line) ? "border-brand bg-brand text-white" : "border-slate2/50 bg-white text-ink hover:border-brand"}`}>
              {text}
            </button>
          ))}
        </div>
      ))}
      <label className="mt-3 block text-sm font-semibold text-ink">
        {label}
        <textarea name={name} value={value} onChange={(e) => onChange(e.target.value)} rows={9} maxLength={4000} spellCheck className="field mt-1 resize-y font-mono text-sm font-normal" />
      </label>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <select aria-label="Load a saved template" value="" onChange={(e) => onChange(templates.find((t) => t.name === e.target.value)?.text ?? value)} className="field max-w-56 py-1.5 text-sm">
          <option value="">Load a template...</option>
          {templates.map((t) => <option key={t.name}>{t.name}</option>)}
        </select>
        <button type="button" className={small} disabled={pending || !value.trim()} onClick={() => { const n = prompt("Name this template"); if (n) run(() => saveTemplateAction(n, value)); }}>Save as template</button>
        <button type="button" className={small} disabled={pending || !templates.some((t) => t.text === value.trim())} onClick={() => { const t = templates.find((x) => x.text === value.trim()); if (t && confirm(`Delete the template "${t.name}"?`)) run(() => deleteTemplateAction(t.name)); }}>Delete template</button>
        <button type="button" className={small} disabled={!value} onClick={() => onChange("")}>Clear</button>
        <span className="ml-auto text-xs">{value.length} / 4000</span>
      </div>
    </div>
  );
}
