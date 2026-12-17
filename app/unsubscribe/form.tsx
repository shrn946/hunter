"use client";

import { useActionState } from "react";
import { unsubscribeAction } from "./actions";

export function UnsubscribeForm({ email }: { email: string }) {
  const [state, action, pending] = useActionState(unsubscribeAction, undefined);
  if (state?.done) return <p role="status" className="border-l-4 border-accent bg-mist px-4 py-3 font-semibold text-ink">{state.message}</p>;
  return (
    <form action={action} className="grid gap-4">
      <label className="block text-sm font-semibold text-ink">Your email address<input name="email" type="email" required maxLength={180} defaultValue={email} className="field mt-1 font-normal" /></label>
      {state && <p role="alert" className="text-sm font-semibold text-red-700">{state.message}</p>}
      <button type="submit" className="btn" disabled={pending}>{pending ? "One moment..." : "Unsubscribe"}</button>
    </form>
  );
}
