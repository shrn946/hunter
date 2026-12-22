"use client";

// The Analyze, Demo, Results and Email icons of a Clients row, for a record on the Search page. They work once the business is in the client list.
import Link from "next/link";
import { useState } from "react";
import { AnalyzeIcon, EyeIcon, LockIcon, MailIcon, PencilIcon, SparkIcon } from "@/components/icons";
import { EmailComposer } from "@/components/email-composer";
import { IconButton } from "@/components/workflow/icon-button";
import { Modal } from "@/components/workflow/modal";
import { AnalyzePopup, type AnalyzeSetup } from "@/components/search/analyze-popup";
import type { Brand } from "@/lib/email-design";
import { recordToolsAction, type RecordTools } from "@/lib/flow-actions";
import type { Reminder } from "@/lib/reminder";

type Props = { website: string; name: string; ready: boolean; local: boolean; live: string; brand: Brand; reminder: Reminder; setup: AnalyzeSetup; onNote: (text: string) => void };

export function RecordTools({ website, name, ready, local, live, brand, reminder, setup, onNote }: Props) {
  const [busy, setBusy] = useState(false);
  const [popup, setPopup] = useState<"results" | "email" | "analyze" | "">("");
  const [tools, setTools] = useState<RecordTools>();
  const off = !ready || !website;
  const why = !website ? "No website" : "Add to client list first";

  async function load() {
    setBusy(true);
    const out = await recordToolsAction(website).catch(() => null);
    setBusy(false);
    if (!out?.ok || !out.tools) { onNote(out?.message ?? "Could not load this business."); return null; }
    setTools(out.tools);
    return out.tools;
  }
  async function open(kind: "results" | "email" | "analyze") {
    const t = await load();
    if (t) setPopup(kind);
  }
  const sendOn = tools && local && live && tools.demoId ? `${live}/leads?q=${encodeURIComponent(tools.name)}&write=${tools.demoId}` : undefined;

  return (
    <>
      <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-mist pt-2">
        <IconButton label={off ? `Analyze: ${why}` : tools?.analysis === "Completed" ? "Analyze again" : "Analyze website"} disabled={off || busy} onClick={() => open("analyze")}><AnalyzeIcon /></IconButton>
        {local
          ? <IconButton label={off ? `Demo: ${why}` : "Generate or edit the demo on the Clients page"} disabled={off} href={off ? undefined : `/workflow?find=${encodeURIComponent(name)}`}>{tools?.built ? <PencilIcon /> : <SparkIcon />}</IconButton>
          : <IconButton label="Demo: Local Machine Required" disabled><LockIcon /></IconButton>}
        <IconButton label={off ? `Results: ${why}` : "View results"} disabled={off || busy} onClick={() => open("results")}><EyeIcon /></IconButton>
        <IconButton label={off ? `Email: ${why}` : "Email"} disabled={off || busy} onClick={() => open("email")}><MailIcon /></IconButton>
      </div>
      {popup === "analyze" && tools && <AnalyzePopup target={{ key: tools.key, name: tools.name, url: tools.website }} setup={setup} onClose={() => setPopup("")} />}
      {popup === "results" && tools && (
        <Modal light title={`Results for ${tools.name}`} onClose={() => setPopup("")}>
          <div className="grid gap-4 p-5 text-sm">
            <div className="border border-slate2/30 bg-white p-4">
              <p className="mb-2 font-semibold text-ink">Problems found</p>
              {tools.analysis !== "Completed" ? <p>Not analyzed yet. Press the analyze icon.</p> : tools.findings.length ? <ul className="list-disc space-y-1 pl-5">{tools.findings.map((f) => <li key={f}>{f}</li>)}</ul> : <p>Nothing recorded.</p>}
              {tools.analysisId && <Link href={`/analysis/${tools.analysisId}`} className="mt-3 inline-block text-sm font-semibold text-brand underline">Full analysis</Link>}
            </div>
            {tools.summary && <div className="border border-slate2/30 bg-white p-4"><p className="mb-1 font-semibold text-ink">About the business</p><p>{tools.summary}</p></div>}
            {tools.body && (
              <div className="border border-slate2/30 bg-white p-4">
                <p className="mb-2"><span className="font-semibold text-ink">Subject:</span> {tools.subject}</p>
                <pre className="whitespace-pre-wrap break-words font-sans text-sm">{tools.body}</pre>
                <button type="button" className="mt-3 border border-brand px-3 py-1.5 text-xs font-semibold text-brand hover:bg-brand hover:text-white" onClick={() => setPopup("email")}>Email</button>
              </div>
            )}
          </div>
        </Modal>
      )}
      {popup === "email" && tools && (
        <Modal title={`Email ${tools.name}`} onClose={() => setPopup("")}>
          <EmailComposer popup brand={brand} reminder={reminder} schedule={tools.schedule} versions={tools.versions} sendOn={sendOn ?? (local ? "" : undefined)} close={() => setPopup("")}
            written={tools.body ? { subject: tools.subject, body: tools.body } : undefined}
            row={{ id: tools.demoId, business: tools.name, email: tools.email, built: tools.built, link: tools.link, unsubscribed: tools.unsubscribed, website: tools.website }} />
        </Modal>
      )}
    </>
  );
}
