"use client";

import { useRef } from "react";
import { useRun } from "@/components/studio/shared";
import { uploadFileAction } from "@/lib/flow-actions";

export function UploadFile({ files, local }: { files: string[]; local: boolean }) {
  const { run, pending, notice } = useRun();
  const form = useRef<HTMLFormElement>(null);
  return (
    <>
      {notice}
      <form ref={form} className="flex flex-wrap items-center gap-4 border-t-4 border-accent bg-white px-4 py-4"
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          run(() => uploadFileAction(data), () => form.current?.reset());
        }}>
        <input type="file" name="file" required accept=".xlsx,.xls,.csv" aria-label="Excel or CSV file" className="text-sm" />
        <button className="btn" disabled={pending}>{pending ? "Uploading..." : "Upload File"}</button>
        <span className="text-sm">{!local ? "Its new businesses are added to the list below." : files.length ? `Saved files: ${files.join(", ")}` : "No files yet."}</span>
      </form>
    </>
  );
}
