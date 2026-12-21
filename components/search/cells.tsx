"use client";

// The small pieces a business row is made of, used by the one table: email and phone boxes, the platform badge, social names.
import { useState } from "react";
import { SocialIcon } from "@/components/icons";
import { emailProblem, splitEmails } from "@/lib/emails";
import { TYPE_LABEL } from "@/lib/phones";
import type { Found } from "@/lib/flow-actions";

export type Row = Found & { id: string };
export const shown = (url: string) => url.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "");
export const Dash = () => <span className="text-slate2">-</span>;
/** Address without the tracking part (?utm_...), so it fits and reads cleanly. */
export const clean = (url: string) => shown(url).split(/[?#]/)[0].replace(/\/$/, "");
export const SOCIAL_NAME = (s: string) => {
  if (/whatsapp|wa\.me/i.test(s)) return "WhatsApp";
  if (/youtu/i.test(s)) return "YouTube";
  const host = /(facebook|instagram|linkedin|twitter|x|tiktok|pinterest)\.com/i.exec(s)?.[1]?.toLowerCase();
  return host ? ({ facebook: "Facebook", instagram: "Instagram", linkedin: "LinkedIn", twitter: "X", x: "X", tiktok: "TikTok", pinterest: "Pinterest" }[host] ?? "Link") : "Link";
};
export const BAD = /could not open|timed out/i;

const XButton = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <button type="button" title={label} aria-label={label} onClick={onClick} className="inline-flex size-5 items-center justify-center text-slate2 hover:text-red-700"><svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6L6 18" /></svg></button>
);

/** The email addresses of one result, with a box to add more. They are kept on the row, and saved with the business when it is in your list. */
export function EmailCell({ r, onAdd, onRemove, busy }: { r: Row; onAdd: (r: Row, emails: string) => void; onRemove: (r: Row, email: string) => void; busy: boolean }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [problem, setProblem] = useState("");
  function submit(e: React.FormEvent) {
    e.preventDefault();
    const bad = emailProblem(text);
    if (bad || !splitEmails(text).length) return setProblem(bad || "Enter an email address.");
    onAdd(r, text);
    setText("");
    setProblem("");
    setOpen(false);
  }
  return (
    <div className="space-y-1">
      {splitEmails(r.email).length ? splitEmails(r.email).map((e) => <span key={e} className="flex items-center gap-1"><a href={`mailto:${e}`} className="break-all text-brand underline">{e}</a><XButton label={`Remove ${e}`} onClick={() => onRemove(r, e)} /></span>) : <Dash />}
      {open ? (
        <form onSubmit={submit} className="space-y-1">
          <input type="text" autoFocus aria-label={`Extra email for ${r.name}`} placeholder="name@example.com" value={text} onChange={(e) => setText(e.target.value)} className="field w-full py-1 text-xs" />
          {problem && <p className="text-[11px] font-semibold text-red-700">{problem}</p>}
          <span className="flex gap-2"><button className="border border-brand px-2 py-0.5 text-[11px] font-semibold text-brand hover:bg-brand hover:text-white disabled:opacity-50" disabled={busy}>Add</button><button type="button" className="text-[11px] underline" onClick={() => { setOpen(false); setProblem(""); }}>Cancel</button></span>
        </form>
      ) : <button type="button" className="text-[11px] font-semibold text-brand underline" onClick={() => setOpen(true)}>+ Add email</button>}
    </div>
  );
}

const WA_LOOK = { yes: "border-emerald-600 bg-emerald-50 text-emerald-800", site: "border-emerald-600 bg-emerald-50 text-emerald-800", no: "border-red-600 bg-red-50 text-red-700", "": "border-slate2/50 bg-mist text-muted" };
const phoneOk = (p: string) => /^[+\d][\d\s().\-]{5,}$/.test(p) && p.replace(/\D/g, "").length >= 7 && p.replace(/\D/g, "").length <= 15;

/** The phone numbers of one result: each tidied, with its line type, a WhatsApp status you can set, and a box to add more. */
export function PhoneCell({ r, onAdd, onMark, onRemove, onCheck, busy }: { r: Row; onAdd: (r: Row, phones: string) => void; onMark: (r: Row, number: string, answer: string) => void; onRemove: (r: Row, text: string) => void; onCheck: (r: Row) => void; busy: boolean }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [problem, setProblem] = useState("");
  function submit(e: React.FormEvent) {
    e.preventDefault();
    const list = text.split(/[,;|\n]/).map((x) => x.trim()).filter(Boolean);
    const bad = list.find((x) => !phoneOk(x));
    if (bad || !list.length) return setProblem(bad ? `"${bad.slice(0, 30)}" is not a phone number.` : "Enter a phone number.");
    onAdd(r, list.join(", "));
    setText("");
    setProblem("");
    setOpen(false);
  }
  return (
    <div className="space-y-2">
      {r.phones.length === 0 && <Dash />}
      {r.phones.map((p) => (
        <div key={p.text} className="space-y-0.5">
          <span className="flex flex-wrap items-center gap-1">
            <a href={`tel:${p.text.replace(/[^\d+]/g, "")}`} className="whitespace-nowrap">{p.text}</a>
            {TYPE_LABEL[p.type] && <span className="border border-slate2/40 px-1 text-[10px] font-semibold uppercase tracking-wide text-muted">{TYPE_LABEL[p.type]}</span>}
            <XButton label={`Remove ${p.text}`} onClick={() => onRemove(r, p.text)} />
            {p.number && <a href={`https://web.whatsapp.com/send?phone=${p.number}`} target="_blank" rel="noreferrer" title={`Open +${p.number} in WhatsApp Web`} aria-label={`Open +${p.number} in WhatsApp Web`} className="text-brand hover:text-ink"><SocialIcon name="WhatsApp" /></a>}
          </span>
          {p.number ? (
            <select aria-label={`Is ${p.text} on WhatsApp?`} value={p.whatsapp === "site" ? "" : p.whatsapp} disabled={busy} onChange={(e) => onMark(r, p.number, e.target.value)} className={`border px-1 py-0.5 text-[11px] font-semibold ${WA_LOOK[p.whatsapp]}`}>
              <option value="">{p.whatsapp === "site" ? "WhatsApp on their website" : "WhatsApp: not checked"}</option>
              <option value="yes">On WhatsApp</option>
              <option value="no">Not on WhatsApp</option>
            </select>
          ) : <span className="block text-[11px] text-muted">Add the country code (+...) to check WhatsApp.</span>}
        </div>
      ))}
      {open ? (
        <form onSubmit={submit} className="space-y-1">
          <input autoFocus aria-label={`Extra phone for ${r.name}`} placeholder="+61 400 000 000" value={text} onChange={(e) => setText(e.target.value)} className="field w-full py-1 text-xs" />
          {problem && <p className="text-[11px] font-semibold text-red-700">{problem}</p>}
          <span className="flex gap-2"><button className="border border-brand px-2 py-0.5 text-[11px] font-semibold text-brand hover:bg-brand hover:text-white disabled:opacity-50" disabled={busy}>Add</button><button type="button" className="text-[11px] underline" onClick={() => { setOpen(false); setProblem(""); }}>Cancel</button></span>
        </form>
      ) : (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <button type="button" className="text-[11px] font-semibold text-brand underline" onClick={() => setOpen(true)}>+ Add phone</button>
          {r.website && r.phones.length > 0 && <button type="button" disabled={busy} onClick={() => onCheck(r)} title="Reads the website for a WhatsApp number and marks the numbers it matches." className="text-[11px] font-semibold text-slate2 hover:text-brand hover:underline disabled:opacity-50">Check WhatsApp</button>}
        </div>
      )}
    </div>
  );
}

const PLATFORM_LOOK: Record<string, [string, string]> = {
  WordPress: ["W", "bg-sky-700"], "WooCommerce (WordPress)": ["W", "bg-purple-700"], Shopify: ["S", "bg-emerald-600"], Wix: ["Wx", "bg-slate-800"], Squarespace: ["Sq", "bg-black"],
  Webflow: ["Wf", "bg-blue-600"], Weebly: ["Wb", "bg-sky-500"], "GoDaddy Builder": ["G", "bg-teal-600"], Joomla: ["J", "bg-orange-600"], Drupal: ["D", "bg-blue-800"],
  Magento: ["M", "bg-orange-500"], "Next.js": ["N", "bg-black"], Nuxt: ["Nu", "bg-emerald-700"],
};

/** The platform the website is built on, as a small coloured badge with its initial. */
export function PlatformBadge({ platform }: { platform?: string }) {
  if (!platform) return null;
  const [letter, colour] = PLATFORM_LOOK[platform] ?? ["", ""];
  const bad = BAD.test(platform) || platform === "No website";
  return (
    <span title={`Website platform: ${platform}`} className={`inline-flex items-center gap-1 border px-1 py-0.5 text-[11px] font-semibold ${bad ? "border-amber-300 bg-amber-50 text-amber-800" : "border-brand/40 text-brand"}`}>
      {letter && <span aria-hidden className={`inline-flex size-4 items-center justify-center rounded-full text-[9px] font-bold text-white ${colour}`}>{letter}</span>}
      {platform}
    </span>
  );
}

