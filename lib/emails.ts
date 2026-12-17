// A lead can have several addresses. They are kept together in the one email field, "a@x.com, b@y.com".
import { z } from "zod";

/** The most the email column holds. */
export const EMAIL_FIELD = 190;

export const splitEmails = (value: string | null | undefined) => [...new Set((value ?? "").split(/[\s,;]+/).map((e) => e.trim().toLowerCase()).filter(Boolean))];
export const joinEmails = (list: string[]) => splitEmails(list.join(",")).join(", ");
export const isEmail = (value: string) => z.email().safeParse(value).success;

/** What is wrong with a typed list of addresses, or "" when it can be saved. */
export function emailProblem(value: string) {
  const list = splitEmails(value);
  const bad = list.find((e) => !isEmail(e));
  if (bad) return `"${bad.slice(0, 60)}" is not a valid email address.`;
  return list.join(", ").length > EMAIL_FIELD ? "Too many addresses for one lead: remove one." : "";
}

/** A form value: any number of addresses, checked one by one, tidied into "a, b". May be empty. */
export const EmailList = z.string().trim().max(1000).superRefine((value, ctx) => {
  const problem = emailProblem(value);
  if (problem) ctx.addIssue({ code: "custom", message: problem });
}).transform((value) => joinEmails([value]));
