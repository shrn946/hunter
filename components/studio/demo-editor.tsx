"use client";

import { useState } from "react";
import { editDemoAction, pageCodeAction, savePageCodeAction, type Template } from "@/lib/editor-actions";
import type { Site } from "./generate";
import { PromptBox } from "./prompt-box";
import { LocalOnly, useRun } from "./shared";
import { small } from "./styles";

export function DemoEditor({ site, templates, close, studio }: { site: Site; templates: Template[]; close: () => void; studio: boolean }) {
  const { run, pending, notice } = useRun();
  const [form, setForm] = useState({ businessName: site.business, email: site.email, websiteUrl: site.url ?? "", details: site.details, prompt: site.built ? "" : site.prompt });
  const [code, setCode] = useState<string>();
  const set = (key: keyof typeof form) => (value: string) => setForm((f) => ({ ...f, [key]: value }));
  const save = (build: boolean) => run(() => editDemoAction(site.id, form, build));
  const label = "block text-sm font-semibold text-ink";

  return (
    <div className="mt-6 grid gap-4 border-t-4 border-accent bg-white p-5">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-xl font-bold tracking-wide text-ink">Edit {site.business}</h3>
        <button type="button" className={small} onClick={close}>Close</button>
      </div>
      {notice}
      <div className="grid gap-3 md:grid-cols-3">
        <label className={label}>Business name<input name="editName" value={form.businessName} onChange={(e) => set("businessName")(e.target.value)} className="field mt-1 font-normal" /></label>
        <label className={label}>Email<input name="editEmail" type="email" value={form.email} onChange={(e) => set("email")(e.target.value)} className="field mt-1 font-normal" /></label>
        <label className={label}>Website address<input name="editUrl" value={form.websiteUrl} onChange={(e) => set("websiteUrl")(e.target.value)} className="field mt-1 font-normal" /></label>
      </div>
      <label className={label}>Website details (text you want used)<textarea name="editDetails" value={form.details} onChange={(e) => set("details")(e.target.value)} rows={4} className="field mt-1 font-normal" /></label>
      {studio && <PromptBox name="editPrompt" value={form.prompt} onChange={set("prompt")} templates={templates} label={site.built ? "What should Claude change?" : "Your prompt for Claude"} />}
      <div className="flex flex-wrap gap-3">
        {!studio && !site.built && <LocalOnly />}
        {studio && <button type="button" className="btn" disabled={pending} onClick={() => save(true)}>{site.built ? "Save and apply changes" : "Save and generate"}</button>}
        <button type="button" className={small} disabled={pending} onClick={() => save(false)}>{studio ? "Save only" : "Save"}</button>
        {studio && site.built && code === undefined && <button type="button" className={small} onClick={() => pageCodeAction(site.id).then(setCode)}>Edit page code</button>}
      </div>
      {code !== undefined && (
        <div>
          <textarea aria-label="Page code" value={code} onChange={(e) => setCode(e.target.value)} rows={18} spellCheck={false} className="field font-mono text-xs" />
          <button type="button" className={`${small} mt-2`} disabled={pending} onClick={() => run(() => savePageCodeAction(site.id, code))}>Save page code</button>
        </div>
      )}
    </div>
  );
}
