import { SERVICES, type Versions } from "@/lib/services";

const chip = (on: boolean) => `border px-3 py-1.5 text-xs font-semibold ${on ? "border-brand bg-brand text-white" : "border-slate2/50 bg-white text-ink hover:border-brand"}`;

/** Picks the service whose email is shown; "" is the main email. Pressing the picked one again goes back to it. */
export function ServiceChoice({ picked, versions, onPick }: { picked: string; versions?: Versions; onPick: (id: string) => void }) {
  return (
    <fieldset>
      <legend className="mb-1 text-sm font-semibold text-ink">Service to offer</legend>
      <div className="flex flex-wrap gap-2">
        <button type="button" aria-pressed={!picked} onClick={() => onPick("")} className={chip(!picked)}>No service: main email</button>
        {Object.entries(SERVICES).map(([id, name]) => (
          <button key={id} type="button" aria-pressed={picked === id} onClick={() => onPick(picked === id ? "" : id)} className={chip(picked === id)}>
            {name}{versions?.[id] ? " \u2713" : ""}
          </button>
        ))}
      </div>
      <p className="mt-1 text-xs">A tick means the email was written for this business; the others are standard texts.</p>
    </fieldset>
  );
}
