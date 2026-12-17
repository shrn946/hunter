// The Results filter in the address bar, as a database condition. Shared by the page and the export.
import { Prisma } from "@prisma/client";

export const STATUSES = ["QUEUED", "RUNNING", "DONE", "FAILED"] as const;
export const pick = <T extends string>(value: unknown, allowed: readonly T[]) => allowed.find((a) => a === value) ?? "";
export type Params = Record<string, string | string[] | undefined>;

export function resultsWhere(params: Params): Prisma.SiteAnalysisWhereInput {
  const q = String(params.q ?? "").trim().slice(0, 100);
  const status = pick(params.status, STATUSES);
  const and: Prisma.SiteAnalysisWhereInput[] = [];
  if (status) and.push({ status });
  const found = (key: "emails" | "phones" | "socialLinks", value: string) => {
    if (value === "with") and.push({ status: "DONE", [key]: { not: [] } });
    if (value === "without") and.push({ status: "DONE", OR: [{ [key]: { equals: [] } }, { [key]: { equals: Prisma.DbNull } }] });
  };
  found("emails", pick(params.email, ["with", "without"] as const));
  found("phones", pick(params.phone, ["with", "without"] as const));
  found("socialLinks", pick(params.social, ["with", "without"] as const));
  if (q) and.push({ OR: [{ websiteUrl: { contains: q } }, { host: { contains: q } }, { businessName: { contains: q } }] });
  return and.length ? { AND: and } : {};
}
