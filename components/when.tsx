"use client";

import { useSyncExternalStore } from "react";

export const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const never = () => () => {};

/** A moment in the reader's own time zone, which the server does not know. */
export function When({ iso }: { iso: string }) {
  return useSyncExternalStore(never, () => when(iso), () => "");
}
