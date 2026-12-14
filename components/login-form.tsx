"use client";

import { useActionState } from "react";
import { login } from "@/lib/auth-actions";

export function LoginForm() {
  const [state, action, pending] = useActionState(login, undefined);
  return (
    <form action={action} className="border-t-4 border-accent bg-white p-8">
      <h1 className="mb-6 text-3xl font-extrabold tracking-wide text-ink">Sign in</h1>
      <label htmlFor="email" className="mb-1 block text-sm font-semibold text-ink">Email</label>
      <input id="email" name="email" type="email" autoComplete="email" required className="field mb-4" />
      <label htmlFor="password" className="mb-1 block text-sm font-semibold text-ink">Password</label>
      <input id="password" name="password" type="password" autoComplete="current-password" required className="field mb-6" />
      <button type="submit" className="btn w-full" disabled={pending}>{pending ? "Signing in..." : "Sign in"}</button>
      {state?.error && <p role="alert" className="mt-4 text-sm font-semibold text-red-700">{state.error}</p>}
    </form>
  );
}
