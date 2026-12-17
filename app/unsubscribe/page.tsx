import type { Metadata } from "next";
import { UnsubscribeForm } from "./form";

export const metadata: Metadata = { title: { absolute: "Unsubscribe | Nyxens" } };

export default async function UnsubscribePage({ searchParams }: { searchParams: Promise<{ email?: string | string[] }> }) {
  // Nothing happens on opening: mail scanners open links, so the button has to be pressed.
  const email = String((await searchParams).email ?? "").slice(0, 180);
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-md border-t-4 border-brand bg-white p-8">
        <p className="font-display text-sm font-bold uppercase tracking-[0.3em] text-brand">Nyxens</p>
        <h1 className="mb-2 mt-1 text-3xl font-extrabold uppercase text-ink">Unsubscribe</h1>
        <p className="mb-5 text-sm">Enter your email address and we will not write to you again.</p>
        <UnsubscribeForm email={email} />
      </div>
    </main>
  );
}
