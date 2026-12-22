"use client";

import { useCallback, useState } from "react";
import { EmailList } from "@/components/email-list";
import { EmailPreview } from "@/components/email-preview";
import { ServiceChoice } from "@/components/service-choice";
import { ALL_SERVICES, standardEmail, type Versions } from "@/lib/services";
import { useRun } from "@/components/studio/shared";
import { small } from "@/components/studio/styles";
import { composeHtml, type Brand } from "@/lib/email-design";
import { ScheduleForm } from "@/components/schedule-form";
import { splitEmails } from "@/lib/emails";
import type { Schedule } from "@/lib/schedule";
import { fillReminder, type Reminder } from "@/lib/reminder";
import { saveEmailsAction, sendDirectAction } from "@/lib/studio-actions";

export type Recipient = { id: string; business: string; email: string; built: boolean; link: string | null; lastSent?: string; unsubscribed?: string[]; website?: string | null };

type Option = { name: string; subject: string; body: string };

/** Starting texts. Every word can be changed before sending. */
export function options(business: string, withDemo: boolean): Option[] {
  const hello = `Hello ${business} team,\n\n`;
  return withDemo
    ? [
        { name: "New design", subject: `A new design for ${business}`, body: `${hello}I had a look at your website and put together a new design idea for it. Would you like to take a look and tell me what you think?` },
        { name: "Short and direct", subject: `${business}: a quick redesign`, body: `${hello}I made a new version of your home page. It only takes a minute to look at. Is it close to what you would want?` },
        { name: "Phones and enquiries", subject: `Your website on a phone`, body: `${hello}I put together a new version of your home page with phone visitors in mind and a clearer way to get in touch. Would you like to take a look?` },
      ]
    : [
        { name: "Introduction", subject: `An idea for ${business}'s website`, body: `${hello}I had a look at your website and have a few ideas to make it easier to use on phones and bring you more enquiries. Would you be open to a short chat?` },
        { name: "Offer a sample", subject: `Shall I show you a new home page?`, body: `${hello}I could put together a sample of how your home page might look, so you can judge it before deciding anything. Would you like to see one?` },
        { name: "Short question", subject: `A question about your website`, body: `${hello}Is your website bringing you the enquiries you want? If not, I have a couple of ideas. Would a short chat be useful?` },
      ];
}

/** The email written by Claude (CLI or API) when the website was analyzed. */
const AI_EMAIL = "AI email";
const chip = (on: boolean, ai = false) => ai && !on ? "border border-violet-500 bg-violet-50 px-3 py-1.5 text-xs font-semibold text-violet-800 hover:border-violet-700" : `border px-3 py-1.5 text-xs font-semibold ${on ? "border-brand bg-brand text-white" : "border-slate2/50 bg-white text-ink hover:border-brand"}`;

/**
 * `written` is offered as the first message. `reminder` is the text from Settings, chosen already for a
 * business that was emailed before. `sendOn` means this computer does not send: the button
 * opens the live site at that address instead. `popup` drops the panel's own heading and frame.
 */
export function EmailComposer({ row, close, written, versions, sendOn, popup, reminder, brand, schedule }: { schedule?: Schedule; versions?: Versions; row: Recipient; reminder: Reminder; brand: Brand; close: () => void; written?: { subject: string; body: string }; sendOn?: string; popup?: boolean }) {
  const { run, pending, notice } = useRun();
  // The send result sits right under the button, so it is seen the moment it happens.
  const sender = useRun();
  const [withDemo, setWithDemo] = useState(!!row.link);
  const gone = row.unsubscribed ?? [];
  const [emails, setEmails] = useState(() => splitEmails(row.email));
  const [chosen, setChosen] = useState(() => splitEmails(row.email).filter((e) => !gone.includes(e)));
  const to = chosen.filter((e) => emails.includes(e) && !gone.includes(e));
  const [repeat, setRepeat] = useState(false);
  const own = written ? [{ name: AI_EMAIL, ...written }] : [];
  const nudge = { name: "Reminder", ...fillReminder(reminder, row.business) };
  const emailFor = (id: string) => versions?.[id] ?? standardEmail(id, row.business);
  const [mail, setMail] = useState(() => (row.lastSent ? nudge : (own[0] ?? options(row.business, !!row.link)[0])));
  const [copied, setCopied] = useState(false);
  const [view, setView] = useState<"send" | "schedule">("send");
  // What the popup opened with, to come back to when no service is picked.
  const [main] = useState(mail);
  const [picked, setPicked] = useState("");
  // Bring the panel into view when it opens, not on every keystroke.
  const ref = useCallback((el: HTMLElement | null) => el?.scrollIntoView({ block: "start" }), []);
  const list = [...own, ...options(row.business, withDemo), nudge];
  const edited = main.body !== mail.body && !list.some((o) => o.body === mail.body) && !ALL_SERVICES.some((id) => emailFor(id).body === mail.body);
  // Each address gets its own message with its own unsubscribe link; the preview shows the first.
  const html = composeHtml(mail.body, withDemo ? row.link : null, brand, to[0], row.website);
  const label = "block text-sm font-semibold text-ink";
  const step = "mb-2 font-display text-xs font-bold uppercase tracking-[0.1em] text-ink";

  function choose(next: boolean) {
    // Your own wording is kept; an untouched starting text is swapped for the matching one.
    if (!edited && mail.body !== written?.body && mail.body !== nudge.body) setMail(options(row.business, next)[0]);
    setWithDemo(next);
  }

  function use(option: Option, service = "") {
    if (edited && !confirm("Replace your message with this one?")) return;
    setMail(option);
    setPicked(service);
  }

  const tile = (value: boolean, title: string, hint: string, disabled = false) => (
    <label className={`flex cursor-pointer items-start gap-3 border-2 p-3 ${withDemo === value ? "border-brand bg-mist" : "border-slate2/30"} ${disabled ? "cursor-not-allowed opacity-60" : ""}`}>
      <input type="radio" name="kind" className="mt-1" checked={withDemo === value} disabled={disabled} onChange={() => choose(value)} />
      <span><span className="block text-sm font-semibold text-ink">{title}</span><span className="block text-xs">{hint}</span></span>
    </label>
  );

  return (
    <section ref={popup ? undefined : ref} aria-label={`Email ${row.business}`} className={popup ? "" : "mt-6 border-t-4 border-accent bg-white p-5"}>
      <div className={popup ? "hidden" : "mb-4 flex items-center justify-between gap-3"}>
        <h3 className="text-xl font-bold tracking-wide text-ink">Email {row.business}</h3>
        <button type="button" className={small} onClick={close}>Close</button>
      </div>
      <div role="tablist" aria-label="Send or schedule" className="mb-4 flex gap-1 border-b border-mist">
        {([["send", "Send email"], ["schedule", schedule ? "Scheduled and follow-ups" : "Schedule and follow-ups"]] as const).map(([id, text]) => (
          <button key={id} type="button" role="tab" aria-selected={view === id} onClick={() => setView(id)} className={`px-4 py-2 text-sm font-semibold ${view === id ? "border-b-4 border-brand text-brand" : "border-b-4 border-transparent text-ink hover:text-brand"}`}>{text}</button>
        ))}
      </div>
      {view === "schedule" && <ScheduleForm inline row={row} schedule={schedule} written={written} versions={versions} reminder={reminder} close={close} />}
      <div hidden={view !== "send"}>
      {notice}
      {row.website && <p className="mb-4 break-all text-sm"><span className="font-semibold text-ink">Their website:</span> <a href={row.website} target="_blank" rel="noreferrer" className="font-semibold text-brand underline">{row.website}</a></p>}
      {row.lastSent && <p className="mb-4 border-l-4 border-accent bg-mist px-4 py-3 text-sm font-semibold text-ink">Last emailed on {row.lastSent}. The reminder is chosen.</p>}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="grid content-start gap-4">
          <div className="grid gap-3 sm:grid-cols-2">
            {tile(true, "With the demo link", row.link ? "They can open the new design." : row.built ? "Upload the demo to live first." : "No demo yet.", !row.link)}
            {tile(false, "Without demo", "A message on its own, no link.")}
          </div>
          <EmailList emails={emails} chosen={chosen} unsubscribed={gone} disabled={pending} onChoose={setChosen}
            onChange={(next, ticked) => run(() => saveEmailsAction(row.id, next), () => { setEmails(next); setChosen(ticked); })} />
          <ServiceChoice picked={picked} versions={versions} onPick={(id) => use(id ? { name: "Service", ...emailFor(id) } : main, id)} />
          <div>
            <p className={step}>Message options</p>
            <p className="mb-2 text-xs">{written ? "The purple \u2726 one was written by Claude when the website was analyzed. " : ""}The reminder text is edited in Settings.</p>
            <div className="flex flex-wrap gap-2">
              {list.map((o) => <button key={o.name} type="button" aria-pressed={mail.body === o.body} className={chip(mail.body === o.body, o.name === AI_EMAIL)} onClick={() => use(o)}>{o.name === AI_EMAIL ? "\u2726 AI email (written from the analysis)" : o.name}</button>)}
            </div>
          </div>
          <div>
            <label className={label}>Subject<input name="subject" maxLength={190} value={mail.subject} onChange={(e) => setMail({ ...mail, subject: e.target.value })} className="field mt-1 font-normal" /></label>
            <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Subject options">
              {list.map((o) => <button key={o.subject} type="button" aria-pressed={mail.subject === o.subject} className={chip(mail.subject === o.subject)} onClick={() => setMail({ ...mail, subject: o.subject })}>{o.subject}</button>)}
            </div>
          </div>
          <label className={label}>Message<textarea name="body" rows={9} maxLength={5000} value={mail.body} onChange={(e) => setMail({ ...mail, body: e.target.value })} className="field mt-1 resize-y font-normal" /></label>
        </div>
        <div className="grid content-start gap-3">
          <p className={step}>Exactly what will be sent</p>
          <div className="border border-slate2/30 bg-white">
            <p className="break-all border-b border-slate2/30 px-4 py-2 text-sm"><span className="font-semibold text-ink">To:</span> {to.join(", ") || "no address ticked"}</p>
            <p className="px-4 py-2 text-sm"><span className="font-semibold text-ink">Subject:</span> {mail.subject}</p>
          </div>
          <EmailPreview html={html} />
          {sendOn !== undefined ? (
            <>
              <p className="border-l-4 border-slate2 bg-mist px-4 py-3 text-sm font-semibold text-ink">Email is sent from the live site only. Copy the message, then paste it there.</p>
              <div className="flex flex-wrap items-center gap-3">
                <button type="button" className="btn" onClick={() => navigator.clipboard.writeText(mail.body.trim()).then(() => setCopied(true))}>{copied ? "Copied" : "Copy message"}</button>
                {sendOn && <a href={sendOn} target="_blank" rel="noreferrer" className="text-sm font-semibold text-brand underline">Open on the live site to send</a>}
              </div>
            </>
          ) : (
            <>
              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" checked={repeat} onChange={(e) => setRepeat(e.target.checked)} className="mt-1" />
                <span><span className="font-semibold text-ink">Testing: allow sending this same email again</span><br />Skips the check that blocks an identical email to the same address. The limit of 20 emails in 24 hours still applies.</span>
              </label>
              <button type="button" className="btn justify-self-start" disabled={sender.pending || !to.length || !mail.subject.trim() || !mail.body.trim()} onClick={() => confirm(`Send this email now to ${to.join(", ")}?`) && sender.run(() => sendDirectAction({ demoId: row.id, to, subject: mail.subject, body: mail.body, withDemo, allowRepeat: repeat }))}>
                {sender.pending ? "Sending..." : "Send email"}
              </button>
              {sender.pending && <p role="status" className="border-l-4 border-slate2 bg-white px-4 py-3 text-sm font-semibold text-ink">Sending to {to.join(", ")}...</p>}
              {sender.notice}
            </>
          )}
        </div>
      </div>
      </div>
    </section>
  );
}
