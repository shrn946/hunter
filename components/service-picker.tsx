"use client";

import { useState } from "react";
import { useRun } from "@/components/studio/shared";
import { saveServicesAction } from "@/lib/service-actions";
import { DESCRIPTIONS, SERVICES } from "@/lib/services";

/** Which services get their own email when a website is analyzed. */
export function ServicePicker({ saved }: { saved: string[] }) {
  const { run, pending, notice } = useRun();
  const [chosen, setChosen] = useState(saved);
  function toggle(id: string, on: boolean) {
    const next = on ? [...chosen, id] : chosen.filter((x) => x !== id);
    setChosen(next);
    run(() => saveServicesAction(next));
  }
  return (
    <div className="mb-4">
      <fieldset className="flex flex-wrap items-center gap-x-4 gap-y-2 bg-white px-4 py-3 text-sm">
        <legend className="sr-only">Write an email for</legend>
        <span aria-hidden className="font-semibold text-ink">Write an email for:</span>
        {Object.entries(SERVICES).map(([id, name]) => (
          <label key={id} title={DESCRIPTIONS[id]} className="flex items-center gap-1.5">
            <input type="checkbox" checked={chosen.includes(id)} disabled={pending} onChange={(e) => toggle(id, e.target.checked)} />
            {name}
          </label>
        ))}
        <span className="basis-full text-xs">Analyzing a website writes a separate email for each one ticked. You pick which to send in the email popup.</span>
      </fieldset>
      {notice}
    </div>
  );
}
