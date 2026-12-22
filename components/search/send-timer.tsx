"use client";

import { useEffect, useState } from "react";

export type Send = { at: string; status: string; zone?: string };

/** One clock for the page's timers: the time now, ticking each second. */
export function useNow() {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return now;
}

const left = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d ? `${d}d ` : ""}${pad(h)}:${pad(m)}:${pad(s % 60)}`;
};

/** The current time, shown above the table. */
export function NowClock() {
  const now = useNow();
  if (now === null) return null;
  const d = new Date(now);
  return <span className="text-xs tabular-nums text-ink" title="Your computer's time">Now: <b>{d.toLocaleDateString(undefined, { day: "numeric", month: "short" })} {d.toLocaleTimeString()}</b></span>;
}

/** When this business's email goes, and how long is left. */
export function SendTimer({ send }: { send: Send }) {
  const now = useNow();
  const when = new Date(send.at);
  const mine = `${when.toLocaleDateString(undefined, { day: "numeric", month: "short" })} ${when.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}`;
  const there = send.zone ? when.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: send.zone }) : "";
  if (send.status === "SENT") return <span className="mt-1 block text-[11px] font-semibold text-green-700">Email sent</span>;
  if (send.status === "FAILED") return <span className="mt-1 block text-[11px] font-semibold text-red-700">Email failed: will be tried again or retry in the email popup</span>;
  if (send.status === "SENDING") return <span className="mt-1 block text-[11px] font-semibold text-amber-700">Sending now…</span>;
  const ms = now === null ? null : Date.parse(send.at) - now;
  return (
    <span className="mt-1 block border-l-4 border-brand bg-mist px-2 py-1 text-[11px] text-ink">
      <b>Email at {mine}</b> (your time){there && <> · {there} theirs</>}<br />
      {ms === null ? "…" : ms <= 0 ? "Due now: sent within a minute" : <>Time left: <b className="tabular-nums">{left(ms)}</b></>}
    </span>
  );
}
