"use client";

import { useState } from "react";
import { useRun } from "@/components/studio/shared";
import { small } from "@/components/studio/styles";
import { removeKeyAction, saveKeyAction, testKeyAction } from "@/lib/settings-actions";

type Key = { name: string; label: string; help: string; managed: boolean; saved: boolean; hint: string; source: string };

function Row({ k }: { k: Key }) {
  const { run, pending, notice } = useRun();
  const [value, setValue] = useState("");
  return (
    <div className="border-t-4 border-brand bg-white p-5">
      <form onSubmit={(e) => { e.preventDefault(); run(() => saveKeyAction(k.name, value), () => setValue("")); }}>
        <label className="block text-sm font-semibold text-ink" htmlFor={k.name}>{k.label}</label>
        <p className="mb-2 text-sm">{k.help}</p>
        <p className={`mb-2 text-sm font-semibold ${k.hint ? "text-ink" : "text-amber-700"}`}>{k.hint ? `Set, ${k.hint} (${k.source}).` : "Not set."}</p>
        {notice}
        <div className="flex flex-wrap items-center gap-2">
          {k.managed ? <span className="text-sm">Update this key in .env or your hosting settings.</span> : <>
            <input id={k.name} type="password" autoComplete="off" value={value} onChange={(e) => setValue(e.target.value)} placeholder={k.hint ? "Paste a new key to replace it" : "Paste the key"} className="field min-w-64 flex-1" />
            <button className="btn" disabled={pending || !value.trim()}>Save</button>
          </>}
          <button type="button" className={small} disabled={pending || !k.hint} onClick={() => run(() => testKeyAction(k.name))}>Test</button>
          {k.saved && <button type="button" className={small} disabled={pending} onClick={() => confirm(`Remove the saved ${k.label}?`) && run(() => removeKeyAction(k.name))}>Remove</button>}
        </div>
      </form>
    </div>
  );
}

export const Keys = ({ keys }: { keys: Key[] }) => <div className="grid gap-5">{keys.map((k) => <Row key={k.name} k={k} />)}</div>;
