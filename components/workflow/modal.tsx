"use client";

import { useEffect, useRef } from "react";

/** A popup over the page. Esc or the Close button shuts it; a click beside it does not, so typed text is not lost. */
export function Modal({ title, onClose, children, light }: { title: string; onClose: () => void; children: React.ReactNode; light?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} aria-label={title} onClose={onClose} className={`m-auto max-h-[92vh] overflow-y-auto border-t-4 border-accent bg-white p-0 text-left ${light ? "w-[min(34rem,95vw)] shadow-xl backdrop:bg-ink/25" : "w-[min(1100px,95vw)] backdrop:bg-ink/70"}`}>
      <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-mist bg-white px-5 py-3">
        <h2 className="font-display text-xl font-bold uppercase text-ink">{title}</h2>
        <button type="button" className="border border-brand px-3 py-1.5 text-xs font-semibold text-brand hover:bg-brand hover:text-white" onClick={() => ref.current?.close()}>Close</button>
      </div>
      <div className="p-5">{children}</div>
    </dialog>
  );
}
