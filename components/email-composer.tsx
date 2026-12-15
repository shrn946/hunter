"use client";

import { useCallback, useState } from "react";
import { useRun } from "@/components/studio/shared";
import { small } from "@/components/studio/styles";
import { saveEmailAction, sendDirectAction } from "@/lib/studio-actions";

export type Recipient = { id: string; business: string; email: string; built: boolean; link: string | null; footer: string; plainFooter: string };

type Option = { name: string; subject: string; body: string };

/** Starting texts. Every word can be changed before sending. */
function options(business: string, withDemo: boolean): Option[] {
  const hello = `Hello ${business} team,\n\n`;
  return withDemo
    ? [
        { name: "New design", subject: `A new design for ${business}`, body: `${hello}I had a look at your website and put together a new design idea for it. Would you like to take a look and tell me what you think?` },
        { name: "Short and direct", subject: `${business}: a quick redesign`, body: `${hello}I made a new version of your home page. It only takes a minute to look at. Is it close to what you would want?` },
        { name: "Phones and enquiries", subject: `Your website on a phone`, body: `${hello}I put together a new version of your home page with phone visitors in mind and a clearer way to get in touch. Would you like to take a look?` },
        { name: "Follow up", subject: `Did you see the design for ${business}?`, body: `${hello}I sent you a new design idea for your website. Did you get a chance to look? I am happy to change anything.` },
      ]
    : [
        { name: "Introduction", subject: `An idea for ${business}'s website`, body: `${hello}I had a look at your website and have a few ideas to make it easier to use on phones and bring you more enquiries. Would you be open to a short chat?` },
        { name: "Offer a sample", subject: `Shall I show you a new home page?`, body: `${hello}I could put together a sample of how your home page might look, so you can judge it before deciding anything. Would you like to see one?` },
        { name: "Short question", subject: `A question about your website`, body: `${hello}Is your website bringing you the enquiries you want? If not, I have a couple of ideas. Would a short chat be useful?` },
        { name: "Follow up", subject: `Following up on your website`, body: `${hello}I wrote to you about your website. Is this something you are thinking about at the moment?` },
      ];
}

const chip = (on: boolean) => `border px-3 py-1.5 text-xs font-semibold ${on ? "border-brand bg-brand text-white" : "border-slate2/50 bg-white text-ink hover:border-brand"}`;

export function EmailComposer({ row, close }: { row: Recipient; close: () => void }) {
  const { run, pending, notice } = useRun();
  const [withDemo, setWithDemo] = useState(!!row.link);
  const [to, setTo] = useState(row.email);
  const [mail, setMail] = useState(() => options(row.business, !!row.link)[0]);
  // Bring the panel into view when it opens, not on every keystroke.
  const ref = useCallback((el: HTMLElement | null) => el?.scrollIntoView({ block: "start" }), []);
  const list = options(row.business, withDemo);
  const edited = !options(row.business, withDemo).some((o) => o.body === mail.body);
  const text = mail.body.trim() + (withDemo ? row.footer : row.plainFooter);
  const label = "block text-sm font-semibold text-ink";
  const step = "mb-2 font-display text-xs font-bold uppercase tracking-[0.1em] text-ink";

  function choose(next: boolean) {
    // Your own wording is kept; an untouched starting text is swapped for the matching one.
    if (!edited) setMail(options(row.business, next)[0]);
    setWithDemo(next);
  }

  function use(option: Option) {
    if (!edited || confirm("Replace your message with this one?")) setMail(option);
  }

  const tile = (value: boolean, title: string, hint: string, disabled = false) => (
    <label className={`flex cursor-pointer items-start gap-3 border-2 p-3 ${withDemo === value ? "border-brand bg-mist" : "border-slate2/30"} ${disabled ? "cursor-not-allowed opacity-60" : ""}`}>
      <input type="radio" name="kind" className="mt-1" checked={withDemo === value} disabled={disabled} onChange={() => choose(value)} />
      <span><span className="block text-sm font-semibold text-ink">{title}</span><span className="block text-xs">{hint}</span></span>
    </label>
  );

  return (
    <section ref={ref} aria-label={`Email ${row.business}`} className="mt-6 border-t-4 border-accent bg-white p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3 className="text-xl font-bold tracking-wide text-ink">Email {row.business}</h3>
        <button type="button" className={small} onClick={close}>Close</button>
      </div>
      {notice}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="grid content-start gap-4">
          <div className="grid gap-3 sm:grid-cols-2">
            {tile(true, "With the demo link", row.link ? "They can open the new design." : row.built ? "Upload the demo to live first." : "No demo yet.", !row.link)}
            {tile(false, "Without demo", "A message on its own, no link.")}
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <label className={`${label} min-w-56 flex-1`}>Send to<input name="to" type="email" value={to} onChange={(e) => setTo(e.target.value)} placeholder="name@business.com" className="field mt-1 font-normal" /></label>
            <button type="button" className={small} disabled={pending || !to.trim() || to.trim().toLowerCase() === row.email} onClick={() => run(() => saveEmailAction(row.id, to.trim()))}>Save address</button>
          </div>
          <div>
            <p className={step}>Message options</p>
            <div className="flex flex-wrap gap-2">
              {list.map((o) => <button key={o.name} type="button" aria-pressed={mail.body === o.body} className={chip(mail.body === o.body)} onClick={() => use(o)}>{o.name}</button>)}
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
          <div className="border border-slate2/30 bg-mist">
            <p className="break-all border-b border-slate2/30 bg-white px-4 py-2 text-sm"><span className="font-semibold text-ink">To:</span> {to || "no address yet"}</p>
            <p className="border-b border-slate2/30 bg-white px-4 py-2 text-sm"><span className="font-semibold text-ink">Subject:</span> {mail.subject}</p>
            <pre className="whitespace-pre-wrap break-words p-4 font-sans text-sm">{text}</pre>
          </div>
          <button type="button" className="btn justify-self-start" disabled={pending || !to.trim() || !mail.subject.trim() || !mail.body.trim()} onClick={() => confirm(`Send this email now to ${to}?`) && run(() => sendDirectAction({ demoId: row.id, to: to.trim(), subject: mail.subject, body: mail.body, withDemo }))}>
            {pending ? "Working..." : "Send email"}
          </button>
        </div>
      </div>
    </section>
  );
}
