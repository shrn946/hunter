"use client";

import { DESCRIPTIONS, NO_SERVICE, SERVICES } from "@/lib/services";

const tab = (on: boolean) => `border px-3 py-1.5 text-xs font-semibold transition-colors ${on ? "border-brand bg-brand text-white" : "border-slate2/50 bg-white text-ink hover:border-brand"}`;

/** Which services the analysis and the email are about: tabs you can switch on together. The popup's Save settings button keeps them. */
export function ServiceSelect({ chosen, onChange: save }: { chosen: string[]; onChange: (next: string[]) => void }) {
  return (
    <fieldset className="mt-4 text-sm">
      <legend className="mb-1 font-semibold text-ink">Services <span className="font-normal text-xs">({chosen.length === 0 ? "none ticked, general email" : `${chosen.length} selected`})</span></legend>
      <div className="flex flex-wrap gap-2">
        <button type="button" aria-pressed={chosen.length === 0} onClick={() => save([])} className={tab(chosen.length === 0)}>{NO_SERVICE}</button>
        {Object.entries(SERVICES).map(([id, name]) => {
          const on = chosen.includes(id);
          return <button key={id} type="button" aria-pressed={on} title={DESCRIPTIONS[id]} onClick={() => save(on ? chosen.filter((x) => x !== id) : [...chosen, id])} className={tab(on)}>{name}</button>;
        })}
      </div>
      <p className="mt-1 text-xs">Pick one or more. Claude writes a separate email for each, and a general one. With none picked it is a general email only.</p>
    </fieldset>
  );
}
