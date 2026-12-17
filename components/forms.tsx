"use client";

import { useActionState } from "react";
import { saveClientAction, saveDemoAction, type FormState } from "@/lib/record-actions";
import { CLIENT_STATUS, DEPLOYMENT_STATUS } from "@/lib/labels";

type Values = Record<string, string | null | undefined>;
type Field = { name: string; label: string; type?: string; area?: boolean; required?: boolean; options?: Record<string, string> };

const CLIENT_FIELDS: Field[] = [
  { name: "businessName", label: "Business name", required: true },
  { name: "status", label: "Status", options: CLIENT_STATUS },
  { name: "websiteUrl", label: "Website address", type: "url" },
  { name: "email", label: "Email (several: separate with commas)" },
  { name: "phone", label: "Phone", type: "tel" },
  { name: "location", label: "Location" },
  { name: "demoUrl", label: "Demo website address", type: "url" },
  { name: "socialLinks", label: "Social links, one per line", area: true },
  { name: "description", label: "Business description", area: true },
  { name: "originalSite", label: "Notes on the current website", area: true },
];

const DEMO_FIELDS: Field[] = [
  { name: "title", label: "Title", required: true },
  { name: "deploymentStatus", label: "Deployment status", options: DEPLOYMENT_STATUS },
  { name: "originalUrl", label: "Original website address", type: "url" },
  { name: "demoUrl", label: "Redesigned demo address", type: "url" },
  { name: "repoUrl", label: "GitHub repository address", type: "url" },
  { name: "notes", label: "What the redesign changes", area: true },
];

function Fields({ fields, initial, state }: { fields: Field[]; initial: Values; state: FormState }) {
  return fields.map((f) => {
    const value = state?.values[f.name] ?? initial[f.name] ?? "";
    return (
      <label key={f.name} className={`block text-sm font-semibold text-ink ${f.area ? "md:col-span-2" : ""}`}>
        {f.label}
        {f.options ? (
          <select name={f.name} defaultValue={value || Object.keys(f.options)[0]} className="field mt-1 font-normal">
            {Object.entries(f.options).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        ) : f.area ? (
          <textarea name={f.name} defaultValue={value} rows={3} className="field mt-1 font-normal" />
        ) : (
          <input name={f.name} type={f.type ?? "text"} defaultValue={value} required={f.required} className="field mt-1 font-normal" />
        )}
      </label>
    );
  });
}

function Footer({ state, pending, label }: { state: FormState; pending: boolean; label: string }) {
  return (
    <div className="flex flex-wrap items-center gap-4 md:col-span-2">
      <button type="submit" className="btn" disabled={pending}>{pending ? "Saving..." : label}</button>
      {state && <p role="alert" className="text-sm font-semibold text-red-700">{state.error}</p>}
    </div>
  );
}

const FORM = "grid gap-4 border-t-4 border-brand bg-white p-6 md:grid-cols-2";

export function ClientForm({ id, initial = {} }: { id?: string; initial?: Values }) {
  const [state, action, pending] = useActionState(saveClientAction.bind(null, id ?? null), undefined);
  return (
    <form key={state?.at} action={action} className={FORM}>
      <Fields fields={CLIENT_FIELDS} initial={initial} state={state} />
      <Footer state={state} pending={pending} label={id ? "Save client" : "Add client"} />
    </form>
  );
}

export function DemoForm({ id, initial = {}, clients }: { id?: string; initial?: Values; clients: { id: string; businessName: string }[] }) {
  const [state, action, pending] = useActionState(saveDemoAction.bind(null, id ?? null), undefined);
  const client: Field = { name: "clientId", label: "Client", options: Object.fromEntries(clients.map((c) => [c.id, c.businessName])) };
  return (
    <form key={state?.at} action={action} className={FORM}>
      <Fields fields={[client, ...DEMO_FIELDS]} initial={initial} state={state} />
      <Footer state={state} pending={pending} label={id ? "Save demo" : "Add demo"} />
    </form>
  );
}

export function DeleteButton({ action, label, warning }: { action: () => Promise<void>; label: string; warning: string }) {
  return (
    <form action={action} onSubmit={(e) => { if (!confirm(warning)) e.preventDefault(); }}>
      <button type="submit" className="border border-red-700 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-700 hover:text-white">{label}</button>
    </form>
  );
}
