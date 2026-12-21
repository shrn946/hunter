"use client";

// The businesses a search found that are not in the list yet. They show in the one table, above the list, until you add them.
import { createContext, useContext, useState } from "react";
import { useRouter } from "next/navigation";
import { useRun } from "@/components/studio/shared";
import { checkRecordWhatsAppAction } from "@/lib/contact-actions";
import { joinEmails, splitEmails } from "@/lib/emails";
import { addEmailsAction, addLeadsAction, addPhonesAction, reanalyzeFoundAction, type Found } from "@/lib/flow-actions";
import { markWhatsAppAction } from "@/lib/whatsapp-actions";
import type { Row } from "./cells";

type Ctx = {
  prospects: Row[];
  /** Replaces what the search found. Those already in the list are not kept: the list shows them. */
  show: (found: Found[]) => void;
  pending: boolean;
  notice: React.ReactNode;
  addOne: (r: Row) => void;
  addAll: () => void;
  addEmail: (r: Row, emails: string) => void;
  addPhone: (r: Row, phones: string) => void;
  markWa: (r: Row, number: string, answer: string) => void;
  again: (r: Row) => void;
  removeEmail: (r: Row, email: string) => void;
  removePhone: (r: Row, text: string) => void;
  checkWa: (r: Row) => void;
};

const Prospects = createContext<Ctx | null>(null);
export const useProspects = () => useContext(Prospects);

export function ProspectsProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { run, pending, notice } = useRun();
  const [list, setList] = useState<Row[]>([]);
  const patch = (id: string, change: Partial<Row>) => setList((all) => all.map((x) => (x.id === id ? { ...x, ...change } : x)));
  const gone = (ids: string[]) => { setList((all) => all.filter((x) => !ids.includes(x.id))); router.refresh(); };

  const ctx: Ctx = {
    prospects: list,
    show: (found) => setList(found.filter((f) => !f.have).map((f, i) => ({ ...f, id: `p${i}` }))),
    pending,
    notice,
    addOne: (r) => run(() => addLeadsAction([r]), () => gone([r.id])),
    addAll: () => run(() => addLeadsAction(list), () => gone(list.map((x) => x.id))),
    addEmail: (r, emails) => {
      const joined = joinEmails([r.email ?? "", emails]);
      const apply = () => patch(r.id, { email: joined });
      if (r.have) run(() => addEmailsAction(r.website, emails), apply);
      else apply();
    },
    addPhone: (r, phones) => {
      const apply = () => patch(r.id, { phone: [r.phone, phones].filter(Boolean).join(", "), phones: [...r.phones, ...phones.split(", ").map((t) => ({ text: t, number: t.startsWith("+") ? t.replace(/\D/g, "") : "", type: "unknown" as const, whatsapp: "" as const }))] });
      if (r.have) run(() => addPhonesAction(r.website, phones), apply);
      else apply();
    },
    markWa: (r, number, answer) => run(() => markWhatsAppAction(number, answer), () => patch(r.id, { phones: r.phones.map((p) => (p.number === number ? { ...p, whatsapp: answer as "yes" | "no" | "" } : p)) })),
    removeEmail: (r, email) => patch(r.id, { email: splitEmails(r.email ?? "").filter((e) => e.toLowerCase() !== email.toLowerCase()).join(", ") }),
    removePhone: (r, text) => {
      const digits = (t: string) => t.replace(/\D/g, "").slice(-9);
      patch(r.id, { phones: r.phones.filter((p) => digits(p.text) !== digits(text)), phone: r.phone.split(/,\s*/).filter((t) => t && digits(t) !== digits(text)).join(", ") });
    },
    checkWa: (r) => run(async () => {
      const out = await checkRecordWhatsAppAction(r.website, r.name);
      if (out.contact) patch(r.id, { phone: out.contact.phone, phones: out.contact.phones as Row["phones"] });
      return out;
    }),
    again: (r) => run(async () => {
      const out = await reanalyzeFoundAction(r);
      if (out.row) patch(r.id, { ...out.row, id: r.id });
      return out;
    }),
  };
  return <Prospects.Provider value={ctx}>{children}</Prospects.Provider>;
}
