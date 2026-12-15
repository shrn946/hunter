"use client";

import { useState } from "react";
import { addProjectAction, analyzeAction } from "@/lib/studio-actions";
import type { Template } from "@/lib/editor-actions";
import { PromptBox } from "./prompt-box";
import { LocalOnly, useRun } from "./shared";

export type Start = { clientId: string; businessName: string; websiteUrl: string; email: string };

const EMPTY = { clientId: "", businessName: "", websiteUrl: "", email: "", phone: "", location: "", socialLinks: "", details: "", prompt: "" };

/** One project at a time: paste the website, let Claude read it, check the boxes, add it. */
export function AddProject({ start, templates, studio }: { start?: Start; templates: Template[]; studio: boolean }) {
  const { run, pending, notice } = useRun();
  const [form, setForm] = useState({ ...EMPTY, ...start });
  const set = (key: keyof typeof EMPTY) => (value: string) => setForm((f) => ({ ...f, [key]: value }));
  const [withDemo, setWithDemo] = useState(false);
  const add = () => run(() => addProjectAction(form, studio && withDemo), () => setForm(EMPTY));
  const [reading, setReading] = useState(false);
  const label = "block text-sm font-semibold text-ink";

  function analyze() {
    setReading(true);
    run(async () => {
      const result = await analyzeAction(form.websiteUrl);
      const found = result.found;
      // A box you already filled in is only replaced when the site gave something for it.
      if (found) setForm((f) => ({
        ...f, websiteUrl: result.url!, businessName: found.businessName || f.businessName, email: found.email || f.email, phone: found.phone || f.phone,
        location: found.location || f.location, socialLinks: found.socialLinks.join("\n") || f.socialLinks, details: found.details || f.details,
      }));
      setReading(false);
      return result;
    });
  }

  return (
    <form className="grid gap-4 border-t-4 border-brand bg-white p-6" onSubmit={(e) => { e.preventDefault(); add(); }}>
      {notice}
      <div className="flex flex-wrap items-end gap-3">
        <label className={`${label} min-w-64 flex-1`}>Website address<input name="websiteUrl" maxLength={500} placeholder="example.com" value={form.websiteUrl} onChange={(e) => set("websiteUrl")(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (studio) analyze(); } }} className="field mt-1 font-normal" /></label>
        {studio && <button type="button" className="btn" disabled={pending || !form.websiteUrl.trim()} onClick={analyze}>{reading ? "Reading the site..." : "Analyze website"}</button>}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <label className={label}>Business name<input name="businessName" required maxLength={190} value={form.businessName} onChange={(e) => set("businessName")(e.target.value)} className="field mt-1 font-normal" /></label>
        <label className={label}>Email (for the proposal)<input name="email" type="email" maxLength={190} value={form.email} onChange={(e) => set("email")(e.target.value)} className="field mt-1 font-normal" /></label>
        <label className={label}>Phone<input name="phone" maxLength={60} value={form.phone} onChange={(e) => set("phone")(e.target.value)} className="field mt-1 font-normal" /></label>
        <label className={label}>Location<input name="location" maxLength={190} value={form.location} onChange={(e) => set("location")(e.target.value)} className="field mt-1 font-normal" /></label>
      </div>
      <label className={label}>Social links, one per line<textarea name="socialLinks" rows={3} value={form.socialLinks} onChange={(e) => set("socialLinks")(e.target.value)} className="field mt-1 font-normal" /></label>
      <label className={label}>About the business (used to design the demo)<textarea name="details" rows={6} maxLength={8000} value={form.details} onChange={(e) => set("details")(e.target.value)} className="field mt-1 font-normal" /></label>
      {studio ? (
        <details>
          <summary className="cursor-pointer text-sm font-semibold text-brand">Add your own prompt (optional)</summary>
          <div className="mt-3"><PromptBox name="prompt" value={form.prompt} onChange={set("prompt")} templates={templates} label="Your prompt for Claude" /></div>
        </details>
      ) : <p className="text-sm">Reading websites and generating demos happen on your computer. Clients added here appear there too.</p>}
      <div className="flex flex-wrap gap-3">
        <button type="submit" className="btn" disabled={pending}>Add client</button>
        {studio && <label className="flex items-center gap-2 text-sm font-semibold text-ink"><input type="checkbox" name="withDemo" checked={withDemo} onChange={(e) => setWithDemo(e.target.checked)} />Create a demo too</label>}
        {!studio && <span className="flex items-center gap-2 text-sm font-semibold text-ink">Create a demo: <LocalOnly /></span>}
      </div>
    </form>
  );
}
