"use client";

import { useState } from "react";
import { EmailPreview } from "@/components/email-preview";
import { useRun } from "@/components/studio/shared";
import { composeHtml, type Brand } from "@/lib/email-design";
import { saveSignatureAction } from "@/lib/signature-actions";

const FIELDS = [["name", "Your name"], ["role", "Job title"], ["phone", "Phone"], ["address", "Business address (in the footer)"]] as const;

export function SignatureForm({ brand }: { brand: Brand }) {
  const { run, pending, notice } = useRun();
  const [mail, setMail] = useState(brand);
  return (
    <div className="border-t-4 border-brand bg-white p-5">
      {notice}
      <p className="mb-4 text-sm">Every email has the same header, your signature, a link to the portfolio and an unsubscribe link. Empty fields are left out.</p>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="grid content-start gap-3">
          {FIELDS.map(([key, label]) => (
            <label key={key} className="block text-sm font-semibold text-ink">{label}<input maxLength={150} value={mail[key]} onChange={(e) => setMail({ ...mail, [key]: e.target.value })} className="field mt-1 font-normal" /></label>
          ))}
          <button type="button" className="btn justify-self-start" disabled={pending} onClick={() => run(() => saveSignatureAction({ name: mail.name, role: mail.role, phone: mail.phone, address: mail.address }))}>Save signature</button>
        </div>
        <EmailPreview html={composeHtml("Hello Sample Clinic team,\n\nThis is how your emails look.", null, mail, "owner@sample-clinic.com")} />
      </div>
    </div>
  );
}
