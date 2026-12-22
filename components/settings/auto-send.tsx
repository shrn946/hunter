"use client";

import { useState } from "react";
import { useRun } from "@/components/studio/shared";
import { setAutoScheduleAction } from "@/lib/auto-actions";

export function AutoSend({ on }: { on: boolean }) {
  const { run, pending, notice } = useRun();
  const [value, setValue] = useState(on);
  return (
    <div className="border-t-4 border-brand bg-white p-5">
      {notice}
      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" className="mt-1" checked={value} disabled={pending} onChange={(e) => { const next = e.target.checked; setValue(next); run(() => setAutoScheduleAction(next), undefined); }} />
        <span>
          <span className="font-semibold text-ink">Send new emails automatically at 9:00 AM their time</span>
          <span className="mt-1 block">When an email is written (Analyze), it is scheduled for the next 9:00 AM in the business&apos;s own time zone, daylight saving included, and sent with no further step. Leaving this on is your approval for those emails. Skipped, and noted in the activity log: businesses whose time zone is not certain, with no usable address, unsubscribed, or already scheduled. At most 20 emails go out in 24 hours. Cancel any one in its email popup. On by default.</span>
        </span>
      </label>
    </div>
  );
}
