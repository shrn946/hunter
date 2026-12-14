import { z } from "zod";
import { CLIENT_STATUS, DEPLOYMENT_STATUS } from "./labels";

const text = (max: number) => z.string().trim().max(max, `Keep it under ${max} characters.`).default("");
const optional = (max: number) => text(max).transform((v) => v || null);

/** Only http and https, so a saved address can never run script when clicked. */
const url = text(500)
  .refine((v) => !v || z.url({ protocol: /^https?$/, hostname: z.regexes.domain }).safeParse(v).success, "Use a full web address, like https://example.com")
  .transform((v) => v || null);

const keys = <T extends object>(o: T) => Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];

export const ClientInput = z.object({
  businessName: z.string().trim().min(1, "Enter the business name.").max(190),
  websiteUrl: url,
  email: text(190)
    .refine((v) => !v || z.email().safeParse(v).success, "That email address is not valid.")
    .transform((v) => v.toLowerCase() || null),
  phone: optional(60),
  location: optional(190),
  socialLinks: text(3000)
    .transform((v) => v.split(/\s+/).filter(Boolean))
    .refine((list) => list.every((v) => z.url({ protocol: /^https?$/ }).safeParse(v).success), "Social links: one full web address per line."),
  description: optional(5000),
  originalSite: optional(5000),
  demoUrl: url,
  status: z.enum(keys(CLIENT_STATUS)).default("NEW"),
});

export const DemoInput = z.object({
  clientId: z.string().min(1, "Choose a client."),
  title: z.string().trim().min(1, "Enter a title.").max(190),
  originalUrl: url,
  demoUrl: url,
  repoUrl: url,
  notes: optional(5000),
  deploymentStatus: z.enum(keys(DEPLOYMENT_STATUS)).default("NOT_DEPLOYED"),
});
