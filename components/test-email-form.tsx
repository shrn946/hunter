"use client";

import { useActionState } from "react";
import { testEmailAction } from "@/lib/mail-actions";

export function TestEmailForm({ to, from }: { to: string; from?: string }) {
  const [state, action, pending] = useActionState(testEmailAction, undefined);
  const v = state?.values ?? { to, subject: "Test email from Client Hunter", text: "Hello,\n\nThis is a test email to check that sending works.\n\nNyxens" };
  const label = "block text-sm font-semibold text-ink";
  return (
    <form key={state?.at} action={action} className="grid max-w-2xl gap-4 border-t-4 border-brand bg-white p-6">
      {from && <label className={label}>Sender<input value={from} readOnly aria-readonly className="field mt-1 bg-gray-100 font-normal" /></label>}
      <label className={label}>Send to (several: separate with commas)<input name="to" type="text" inputMode="email" required defaultValue={v.to} className="field mt-1 font-normal" /></label>
      <label className={label}>Subject<input name="subject" required maxLength={190} defaultValue={v.subject} className="field mt-1 font-normal" /></label>
      <label className={label}>Message<textarea name="text" required rows={6} maxLength={5000} defaultValue={v.text} className="field mt-1 font-normal" /></label>
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" className="btn" disabled={pending}>{pending ? "Sending..." : "Send test email"}</button>
        {state && <p role="status" className={`text-sm font-semibold ${state.ok ? "text-ink" : "text-red-700"}`}>{state.message}</p>}
      </div>
    </form>
  );
}
