"use client";

import { useState } from "react";
import { small } from "@/components/studio/styles";
import { emailProblem, isEmail, splitEmails } from "@/lib/emails";

type Props = {
  emails: string[]; chosen: string[]; unsubscribed: string[]; disabled: boolean;
  onChoose: (chosen: string[]) => void;
  /** Saves the whole list; `chosen` is what should be ticked afterwards. */
  onChange: (emails: string[], chosen: string[]) => void;
};

/** A lead's addresses: tick the ones to send to, and add, edit or remove them. */
export function EmailList({ emails, chosen, unsubscribed, disabled, onChoose, onChange }: Props) {
  const [adding, setAdding] = useState("");
  const [editing, setEditing] = useState<{ old: string; value: string }>();
  const [problem, setProblem] = useState("");

  function save(next: string[], ticked: string[]) {
    const wrong = emailProblem(next.join(","));
    setProblem(wrong);
    if (wrong) return false;
    onChange(splitEmails(next.join(",")), ticked);
    return true;
  }
  function add() {
    const fresh = splitEmails(adding);
    if (fresh.length && save([...emails, ...fresh], [...chosen, ...fresh.filter((e) => !unsubscribed.includes(e))])) setAdding("");
  }
  function rename() {
    if (!editing) return;
    const value = editing.value.trim().toLowerCase();
    if (!isEmail(value)) return setProblem(`"${value.slice(0, 60)}" is not a valid email address.`);
    const swap = (list: string[]) => list.map((e) => (e === editing.old ? value : e));
    if (save(swap(emails), swap(chosen))) setEditing(undefined);
  }
  const enter = (e: React.KeyboardEvent, run: () => void) => e.key === "Enter" && (e.preventDefault(), run());

  return (
    <fieldset>
      <legend className="mb-1 text-sm font-semibold text-ink">Send to</legend>
      <ul className="mb-2 grid gap-1">
        {emails.map((email) => (
          <li key={email} className="flex flex-wrap items-center gap-2 border border-slate2/30 px-3 py-1.5 text-sm">
            {editing?.old === email ? (
              <>
                <input aria-label={`New address for ${email}`} autoFocus value={editing.value} onChange={(e) => setEditing({ old: email, value: e.target.value })} onKeyDown={(e) => enter(e, rename)} className="field min-w-52 flex-1 py-1" />
                <button type="button" className={small} disabled={disabled} onClick={rename}>Save</button>
                <button type="button" className={small} onClick={() => { setEditing(undefined); setProblem(""); }}>Cancel</button>
              </>
            ) : (
              <>
                <label className="flex min-w-0 flex-1 items-center gap-2">
                  <input type="checkbox" checked={chosen.includes(email)} disabled={unsubscribed.includes(email)} onChange={(e) => onChoose(e.target.checked ? [...chosen, email] : chosen.filter((c) => c !== email))} />
                  <span className="break-all">{email}</span>
                  {unsubscribed.includes(email) && <span className="text-xs font-semibold text-red-700">Unsubscribed</span>}
                </label>
                <button type="button" aria-label={`Edit ${email}`} className="text-xs font-semibold text-brand underline" onClick={() => setEditing({ old: email, value: email })}>Edit</button>
                <button type="button" aria-label={`Remove ${email}`} className="text-xs font-semibold text-red-700 underline" disabled={disabled} onClick={() => confirm(`Remove ${email} from this lead?`) && save(emails.filter((e) => e !== email), chosen.filter((c) => c !== email))}>Remove</button>
              </>
            )}
          </li>
        ))}
        {!emails.length && <li className="text-sm text-amber-700">No address yet.</li>}
      </ul>
      <div className="flex flex-wrap items-center gap-2">
        <input aria-label="Add an email address" inputMode="email" placeholder="name@business.com" value={adding} onChange={(e) => setAdding(e.target.value)} onKeyDown={(e) => enter(e, add)} className="field min-w-52 flex-1 py-2" />
        <button type="button" className={small} disabled={disabled || !adding.trim()} onClick={add}>Add address</button>
      </div>
      {problem && <p role="alert" className="mt-1 text-sm font-semibold text-red-700">{problem}</p>}
    </fieldset>
  );
}
