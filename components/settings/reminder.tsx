"use client";

import { useState } from "react";
import { useRun } from "@/components/studio/shared";
import { small } from "@/components/studio/styles";
import { BUSINESS, DEFAULT_REMINDER, fillReminder, type Reminder } from "@/lib/reminder";
import { saveReminderAction } from "@/lib/reminder-actions";

export function ReminderForm({ saved }: { saved: Reminder }) {
  const { run, pending, notice } = useRun();
  const [mail, setMail] = useState(saved);
  const sample = fillReminder(mail, "Sample Clinic");
  const label = "block text-sm font-semibold text-ink";

  return (
    <div className="border-t-4 border-brand bg-white p-5">
      {notice}
      <p className="mb-4 text-sm">Write <code className="font-semibold text-ink">{BUSINESS}</code> where the business name goes; it is filled in for each business. The header, demo link, signature and unsubscribe link are added as usual.</p>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="grid content-start gap-3">
          <label className={label}>Subject<input maxLength={150} value={mail.subject} onChange={(e) => setMail({ ...mail, subject: e.target.value })} className="field mt-1 font-normal" /></label>
          <label className={label}>Message<textarea rows={9} maxLength={4000} value={mail.body} onChange={(e) => setMail({ ...mail, body: e.target.value })} className="field mt-1 resize-y font-normal" /></label>
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" className="btn" disabled={pending || !mail.subject.trim() || !mail.body.trim()} onClick={() => run(() => saveReminderAction(mail))}>Save reminder</button>
            <button type="button" className={small} disabled={pending} onClick={() => confirm("Replace your reminder with the standard one?") && run(() => saveReminderAction(null), () => setMail(DEFAULT_REMINDER))}>Use the standard text</button>
          </div>
        </div>
        <div className="content-start">
          <p className="mb-2 font-display text-xs font-bold uppercase tracking-[0.1em] text-ink">Preview</p>
          <div className="border border-slate2/30 bg-mist">
            <p className="border-b border-slate2/30 bg-white px-4 py-2 text-sm"><span className="font-semibold text-ink">Subject:</span> {sample.subject}</p>
            <pre className="whitespace-pre-wrap break-words p-4 font-sans text-sm">{sample.body}</pre>
          </div>
        </div>
      </div>
    </div>
  );
}
