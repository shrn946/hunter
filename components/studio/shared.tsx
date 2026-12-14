"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import type { Result } from "@/lib/studio-actions";

/** Runs a server action and shows what it said. */
export function useRun() {
  const [result, setResult] = useState<Result>();
  const [pending, start] = useTransition();
  const run = (action: () => Promise<Result>, after?: () => void) =>
    start(async () => {
      const next = await action().catch(() => ({ ok: false, message: "That did not work. Refresh the page and try again." }));
      setResult(next);
      if (next.ok) after?.();
    });
  const notice = result && (
    <p role="status" className={`mb-4 border-l-4 bg-white px-4 py-3 text-sm font-semibold ${result.ok ? "border-accent text-ink" : "border-red-700 text-red-700"}`}>{result.message}</p>
  );
  return { run, pending, notice };
}

export function useSelection(ids: string[]) {
  const [picked, setPicked] = useState<string[]>([]);
  const selected = picked.filter((id) => ids.includes(id));
  return {
    selected,
    clear: () => setPicked([]),
    all: <input type="checkbox" aria-label="Select all" checked={ids.length > 0 && selected.length === ids.length} onChange={(e) => setPicked(e.target.checked ? ids : [])} />,
    box: (id: string, label: string) => (
      <input type="checkbox" aria-label={`Select ${label}`} checked={selected.includes(id)} onChange={(e) => setPicked(e.target.checked ? [...selected, id] : selected.filter((x) => x !== id))} />
    ),
  };
}

export function Refresh({ active }: { active: boolean }) {
  const router = useRouter();
  useEffect(() => {
    const timer = setInterval(() => router.refresh(), active ? 5000 : 30000);
    return () => clearInterval(timer);
  }, [router, active]);
  return null;
}
