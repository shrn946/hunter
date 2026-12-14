"use client";

import { useActionState } from "react";
import { testEmailAction } from "@/lib/mail-actions";

export function TestEmailForm({ to }: { to: string }) {
  const [state, action, pending] = useActionState(testEmailAction, undefined);
  const v = state?.values ?? { to, subject: "Test email from Client Hunter", text: "Hello,\n\nThis is a test email to check that sending works.\n\nNyxens" };
  const label = "block text-sm font-semibold text-ink";
  return (
    <form key={state?.at} action={action} className="grid max-w-2xl gap-4 border-t-4 border-brand bg-white p-6">
      <label className={label}>Send to<input name="to" type="email" required defaultValue={v.to} className="field mt-1 font-normal" /></label>
      <label className={label}>Subject<input name="subject" required maxLength={190} defaultValue={v.subject} className="field mt-1 font-normal" /></label>
      <label className={label}>Message<textarea name="text" required rows={6} maxLength={5000} defaultValue={v.text} className="field mt-1 font-normal" /></label>
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" className="btn" disabled={pending}>{pending ? "Sending..." : "Send test email"}</button>
        {state && <p role="status" className={`text-sm font-semibold ${state.ok ? "text-ink" : "text-red-700"}`}>{state.message}</p>}
      </div>
    </form>
  );
}
