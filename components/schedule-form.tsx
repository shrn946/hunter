"use client";

import { useEffect, useState } from "react";
import { EmailList } from "@/components/email-list";
import { ServiceChoice } from "@/components/service-choice";
import { standardEmail, type Versions } from "@/lib/services";
import { options, type Recipient } from "@/components/email-composer";
import { useRun } from "@/components/studio/shared";
import { small } from "@/components/studio/styles";
import { when } from "@/components/when";
import { splitEmails } from "@/lib/emails";
import { FOLLOW_UP_DAYS, SCHEDULE_LABEL, stepName, type FollowUp, type Schedule } from "@/lib/schedule";
import { writeFollowUpsAction } from "@/lib/followup-actions";
import { sendDirectAction } from "@/lib/studio-actions";
import { cancelScheduleAction, detectZoneAction, pauseScheduleAction, retryScheduleAction, saveScheduleAction } from "@/lib/schedule-actions";
import { fillReminder, type Reminder } from "@/lib/reminder";
import { dayIn, nextNine, nineOnDate } from "@/lib/zone-time";
import { saveEmailsAction } from "@/lib/studio-actions";

/** Starting texts for the two follow-ups; change any word. */
function followUp(index: number, business: string, reminder: Reminder): FollowUp {
  const days = FOLLOW_UP_DAYS[index];
  if (!index) return { days, ...fillReminder(reminder, business) };
  if (index === 1) return { days, subject: `An idea for ${business}'s website`, body: `Hello ${business} team,\n\nI know things get busy. I had another look at your website and have a simple idea that could bring you more enquiries. Would you like me to send it over?` };
  return { days, subject: `One last note about ${business}'s website`, body: `Hello ${business} team,\n\nI wrote a little while ago about your website and do not want to keep filling your inbox. If it is something you would like to look at, just reply and I will take it from there. If not, no problem.` };
}

const two = (n: number) => String(n).padStart(2, "0");
const dayOf = (d: Date) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
const timeOf = (d: Date) => `${two(d.getHours())}:${two(d.getMinutes())}`;
const tomorrow = () => {
  const d = new Date(Date.now() + 24 * 60 * 60_000);
  d.setHours(9, 0, 0, 0);
  return d;
};

type Props = { versions?: Versions; row: Recipient; schedule?: Schedule; written?: { subject: string; body: string }; reminder: Reminder; close: () => void; inline?: boolean };

/** The popup behind the clock icon. Rendered only in the browser, so dates are in your time zone. */
export function ScheduleForm({ row, schedule, written, versions, reminder, close, inline }: Props) {
  const emailFor = (id: string) => versions?.[id] ?? standardEmail(id, row.business);
  const { run, pending, notice } = useRun();
  const gone = row.unsubscribed ?? [];
  // A message still waiting (or failed, or cancelled) is opened to be changed; a sent one starts afresh.
  const editing = schedule && schedule.status !== "SENT" ? schedule : undefined;
  const start = editing ?? written ?? (row.lastSent ? fillReminder(reminder, row.business) : options(row.business, !!row.link)[0]);
  const [emails, setEmails] = useState(() => splitEmails(row.email));
  const [chosen, setChosen] = useState(() => editing?.to ?? splitEmails(row.email).filter((e) => !gone.includes(e)));
  const [subject, setSubject] = useState(start.subject);
  const [body, setBody] = useState(start.body);
  const [picked, setPicked] = useState("");
  const [withDemo, setWithDemo] = useState(editing ? editing.withDemo && !!row.link : !!row.link);
  const [first] = useState(() => (editing && Date.parse(editing.at) > Date.now() ? new Date(editing.at) : tomorrow()));
  const [date, setDate] = useState(editing?.localZone ? dayIn(editing.localZone, new Date(editing.at)) : dayOf(first));
  // 9:00 AM on the recipient's own clock: their zone is found from the address, phone number and website, and can be changed.
  const [local, setLocal] = useState(editing?.localZone ? true : !editing);
  const [zoneName, setZoneName] = useState(editing?.localZone ?? "");
  const [zoneLabel, setZoneLabel] = useState(editing?.localZone ? editing.localZone.replace(/_/g, " ") : "");
  const [zoneSure, setZoneSure] = useState(true);
  const [zoneDone, setZoneDone] = useState(!!editing?.localZone);
  const zones = typeof Intl !== "undefined" && "supportedValuesOf" in Intl ? (Intl as unknown as { supportedValuesOf: (k: string) => string[] }).supportedValuesOf("timeZone") : [];
  useEffect(() => {
    if (zoneDone) return;
    let stop = false;
    void detectZoneAction(row.id).then((z) => {
      if (stop) return;
      setZoneDone(true);
      if (z.ok && z.zone) {
        setZoneName(z.zone); setZoneLabel(z.label ?? z.zone); setZoneSure(!!z.sure);
        if (!editing) setDate(dayIn(z.zone, nextNine(z.zone)));
      } else setZoneLabel("");
    }).catch(() => setZoneDone(true));
    return () => { stop = true; };
  }, [row.id, zoneDone, editing]);
  const [time, setTime] = useState(timeOf(first));
  // How far this sequence already is, and so how many follow-ups can still follow the email above.
  const step = editing && editing.status !== "CANCELLED" ? (editing.step ?? 0) : 0;
  const [auto, setAuto] = useState(editing?.status === "SCHEDULED" || editing?.status === "FAILED" ? !!editing.followUps?.length : true);
  const [follow, setFollow] = useState(() => FOLLOW_UP_DAYS.slice(step).map((_, i) => editing?.followUps?.[i] ?? followUp(step + i, row.business, reminder)));
  const change = (i: number, patch: Partial<FollowUp>) => setFollow(follow.map((x, at) => (at === i ? { ...x, ...patch } : x)));
  const to = chosen.filter((e) => emails.includes(e) && !gone.includes(e));
  const useLocal = local && !!zoneName;
  const moment = useLocal && date ? nineOnDate(zoneName, date) : new Date(`${date}T${time}`);
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const status = schedule?.status;
  const sending = status === "SENDING";
  const label = "block text-sm font-semibold text-ink";

  const Shell = ({ children }: { children: React.ReactNode }) => inline ? <div>{children}</div> : (
    <dialog ref={(el) => { if (el && !el.open) el.showModal(); }} onClose={close} aria-label={`Schedule email to ${row.business}`}
      className="m-auto max-h-[90vh] w-[min(40rem,95vw)] border-t-4 border-accent bg-white p-5 backdrop:bg-ink/60">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3 className="text-xl font-bold tracking-wide text-ink">Schedule email to {row.business}</h3>
        <button type="button" className={small} onClick={close}>Close</button>
      </div>
      {children}
    </dialog>
  );
  // Called as a function, not used as a component, so typing in the form does not rebuild it.
  return Shell({ children: (
    <>
      {notice}
      {row.website && <p className="mb-4 break-all text-sm"><span className="font-semibold text-ink">Their website:</span> <a href={row.website} target="_blank" rel="noreferrer" className="font-semibold text-brand underline">{row.website}</a></p>}
      {schedule && (
        <div className={`mb-4 border-l-4 bg-mist px-4 py-3 text-sm ${status === "FAILED" ? "border-red-700" : "border-brand"}`}>
          <p className="font-semibold text-ink">{stepName(schedule.step)} {SCHEDULE_LABEL[schedule.status].toLowerCase()}: {when(schedule.at)}{schedule.localZone && <span className="font-normal"> (9:00 AM in {schedule.localZone.replace(/_/g, " ")})</span>}{schedule.paused && <span className="ml-2 border border-amber-600 bg-amber-50 px-1.5 text-xs text-amber-800">Paused</span>}</p>
          {schedule.byHand && schedule.status === "SENT" && <p>All three follow-ups are sent. Write anything more yourself with the envelope button.</p>}
          {schedule.error && <p className="text-red-700">{schedule.error}</p>}
          <details className="mt-1"><summary className="cursor-pointer text-xs underline">History</summary>
            <ul className="mt-1 text-xs">{schedule.log.map((l, i) => <li key={i}>{when(l.at)} - {l.text}</li>)}</ul>
          </details>
          <div className="mt-2 flex flex-wrap gap-2">
            {status === "SCHEDULED" && <button type="button" className={small} disabled={pending} onClick={() => run(() => pauseScheduleAction(row.id, !schedule.paused))}>{schedule.paused ? "Resume sending" : "Pause: the client is in touch"}</button>}
            {status === "FAILED" && <button type="button" className={small} disabled={pending} onClick={() => confirm(`Send it now to ${schedule.to.join(", ")}?`) && run(() => retryScheduleAction(row.id))}>Retry now</button>}
            {(status === "SCHEDULED" || status === "FAILED") && <button type="button" className={small} disabled={pending} onClick={() => confirm("Cancel this email and its follow-ups? Nothing more will be sent.") && run(() => cancelScheduleAction(row.id))}>Cancel email and follow-ups</button>}
          </div>
        </div>
      )}
      <div className="grid gap-4">
        <EmailList emails={emails} chosen={chosen} unsubscribed={gone} disabled={pending} onChoose={setChosen}
          onChange={(next, ticked) => run(() => saveEmailsAction(row.id, next), () => { setEmails(next); setChosen(ticked); })} />
        <label className={label}>Subject<input maxLength={190} value={subject} onChange={(e) => setSubject(e.target.value)} className="field mt-1 font-normal" /></label>
        <label className={label}>Message<textarea rows={8} maxLength={5000} value={body} onChange={(e) => setBody(e.target.value)} className="field mt-1 resize-y font-normal" /></label>
        <ServiceChoice picked={picked} versions={versions} onPick={(id) => {
          const email = id ? emailFor(id) : start;
          setPicked(id);
          setSubject(email.subject);
          setBody(email.body);
        }} />
        <label className="flex items-center gap-2 text-sm font-semibold text-ink">
          <input type="checkbox" checked={withDemo} disabled={!row.link} onChange={(e) => setWithDemo(e.target.checked)} />
          Include the demo link{!row.link && <span className="font-normal">(no demo link yet)</span>}
        </label>
        <fieldset className="border border-slate2/30 p-3">
          <legend className="px-1 text-sm font-semibold text-ink">When to send</legend>
          <label className="flex items-start gap-2 text-sm font-semibold text-ink">
            <input type="checkbox" className="mt-1" checked={local} onChange={(e) => setLocal(e.target.checked)} />
            <span>Send at 9:00 AM in their local time<span className="block text-xs font-normal">Their time zone follows their country and state, and daylight saving is handled for you, in every follow-up too.</span></span>
          </label>
          {local && (
            <div className="mt-3 grid gap-3">
              {!zoneDone ? <p className="text-xs">Finding their time zone...</p> : (
                <>
                  <p className={`text-xs ${zoneName && zoneSure ? "text-ink" : "font-semibold text-amber-700"}`}>
                    {zoneName ? <>Detected: <strong>{zoneLabel}</strong> ({zoneName.replace(/_/g, " ")}).{!zoneSure && " Check it below."}</> : "Their location could not be found: choose the time zone."}
                  </p>
                  <label className={label}>Time zone
                    <select value={zoneName} onChange={(e) => { setZoneName(e.target.value); setZoneSure(true); setZoneLabel(e.target.value.replace(/_/g, " ")); if (e.target.value) setDate(dayIn(e.target.value, nextNine(e.target.value))); }} className="field mt-1 font-normal">
                      {!zoneName && <option value="">Choose a time zone</option>}
                      {zoneName && !zones.includes(zoneName) && <option value={zoneName}>{zoneName}</option>}
                      {zones.map((z) => <option key={z} value={z}>{z.replace(/_/g, " ")}</option>)}
                    </select>
                  </label>
                  <label className={label}>First day (their calendar)<input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="field mt-1 font-normal" /></label>
                  {zoneName && date && !Number.isNaN(moment.getTime()) && (
                    <p className="border-l-4 border-brand bg-mist px-3 py-2 text-xs font-semibold text-ink">
                      9:00 AM {new Intl.DateTimeFormat("en-GB", { timeZone: zoneName, weekday: "short", day: "numeric", month: "short" }).format(moment)} there is {new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZoneName: "short" }).format(moment)} for you.
                    </p>
                  )}
                </>
              )}
            </div>
          )}
          {!local && (
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className={label}>Date<input type="date" min={dayOf(new Date())} value={date} onChange={(e) => setDate(e.target.value)} className="field mt-1 font-normal" /></label>
              <label className={label}>Time<input type="time" value={time} onChange={(e) => setTime(e.target.value)} className="field mt-1 font-normal" /></label>
            </div>
          )}
        </fieldset>
        <p className="text-xs">{useLocal ? "Sent within about a minute of 9:00 AM their time, with your signature and unsubscribe link." : `Times are in your time zone (${zone}). Sent within about a minute of the time chosen, with your signature and unsubscribe link.`}</p>
        {follow.length > 0 && (
          <fieldset className="border border-slate2/30 p-3">
            <legend className="px-1 text-sm font-semibold text-ink">Follow-ups</legend>
            <label className="flex items-center gap-2 text-sm font-semibold text-ink"><input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} />Send follow-ups automatically</label>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <button type="button" className={small} disabled={pending || !subject.trim() || !body.trim()} title="Written from the first email, the website analysis, the business category and the services chosen."
                onClick={() => run(async () => { const r = await writeFollowUpsAction({ demoId: row.id, subject, body, current: [] }); if (r.followUps) setFollow(follow.map((x, i) => ({ ...x, ...r.followUps![step + i] }))); return r; })}>
                Write the follow-ups with AI
              </button>
              <span className="text-xs">They are never sent until you schedule them or press Send now.</span>
            </div>
            {auto && follow.map((x, i) => (
              <details key={i} className="mt-2 text-sm">
                <summary className="cursor-pointer font-semibold text-brand">{stepName(step + i + 1)}: {x.days} days after the {i || step ? "one before" : "first email"}</summary>
                <div className="mt-2 grid gap-2">
                  <label className={label}>Days later<input type="number" min={1} max={60} value={x.days || ""} onChange={(e) => change(i, { days: Number(e.target.value) })} className="field mt-1 w-28 font-normal" /></label>
                  <label className={label}>Follow-up subject<input maxLength={190} value={x.subject} onChange={(e) => change(i, { subject: e.target.value })} className="field mt-1 font-normal" /></label>
                  <label className={label}>Follow-up message<textarea rows={6} maxLength={5000} value={x.body} onChange={(e) => change(i, { body: e.target.value })} className="field mt-1 resize-y font-normal" /></label>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className={small} disabled={pending || !subject.trim() || !body.trim()}
                      onClick={() => run(async () => { const r = await writeFollowUpsAction({ demoId: row.id, subject, body, only: step + i, current: Array.from({ length: 3 }, (_, k) => (k >= step ? follow[k - step] : undefined) ?? { subject: "", body: "" }) }); if (r.followUps?.[step + i]) change(i, r.followUps[step + i]); return r; })}>
                      Write this one again
                    </button>
                    <button type="button" className={small} disabled={pending || !to.length || !x.subject.trim() || !x.body.trim()}
                      onClick={() => confirm(`Send this follow-up now to ${to.join(", ")}?`) && run(() => sendDirectAction({ demoId: row.id, to, subject: x.subject, body: x.body, withDemo: false }))}>
                      Send this now
                    </button>
                  </div>
                </div>
              </details>
            ))}
            <p className="mt-2 text-xs">After these, the last email is yours to send by hand. If they reply, cancel here or set the lead&apos;s stage to Responded: replies are not detected.</p>
          </fieldset>
        )}
        <button type="button" className="btn justify-self-start" disabled={pending || sending || !to.length || !subject.trim() || !body.trim() || Number.isNaN(moment.getTime()) || (local && !zoneName)}
          onClick={() => run(() => saveScheduleAction({ demoId: row.id, to, subject, body, withDemo, at: moment.toISOString(), ...(useLocal && { localZone: zoneName, localDate: date }), followUps: auto ? follow : [] }))}>
          {status === "SCHEDULED" ? "Save changes" : "Schedule Email"}
        </button>
      </div>
    </>
  ) });
}
