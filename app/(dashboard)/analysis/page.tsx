import { getKey } from "@/lib/keys";
import type { Metadata } from "next";
import Link from "next/link";
import { BatchUpload, SingleForm } from "@/components/analysis/forms";
import { AnalysisTable } from "@/components/analysis/table";
import { EmptyState, PageBanner, Section } from "@/components/page";
import { requireUser } from "@/lib/auth";
import { pick, resultsWhere } from "@/lib/analysis-filter";
import { view } from "@/lib/analysis-data";
import { db } from "@/lib/db";
import { canGenerate, kickOnline } from "@/lib/online";

export const metadata: Metadata = { title: "Website Analysis" };

const TABS = [["batch", "Batch Analysis"], ["single", "Individual Analysis"], ["results", "Results"]] as const;
const STATUSES = ["QUEUED", "RUNNING", "DONE", "FAILED"] as const;
export default async function AnalysisPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser();
  const generate = await canGenerate();
  if (generate) kickOnline();
  const params = await searchParams;
  const tab = TABS.find(([key]) => key === params.tab)?.[0] ?? "batch";
  const include = { client: { select: { businessName: true } } } as const;

  const [counts, seen] = await Promise.all([db.siteAnalysis.groupBy({ by: ["status"], _count: true }), db.setting.findUnique({ where: { key: "worker" } })]);
  const count = (s: string) => counts.find((c) => c.status === s)?._count ?? 0;
  const total = counts.reduce((n, c) => n + c._count, 0);
  const workerOn = !!seen && Date.now() - seen.updatedAt.getTime() < 45_000;
  const waiting = count("QUEUED") + count("RUNNING");

  let rows: ReturnType<typeof view>[] = [];
  if (tab === "batch") {
    const last = await db.siteAnalysis.findFirst({ where: { source: "BATCH" }, orderBy: { createdAt: "desc" }, select: { batchId: true } });
    rows = last ? (await db.siteAnalysis.findMany({ where: { batchId: last.batchId }, orderBy: { createdAt: "asc" }, take: 300, include })).map(view) : [];
  } else if (tab === "single") {
    rows = (await db.siteAnalysis.findMany({ where: { source: "SINGLE" }, orderBy: { createdAt: "desc" }, take: 10, include })).map(view);
  } else {
    rows = (await db.siteAnalysis.findMany({ where: resultsWhere(params), orderBy: { createdAt: "desc" }, take: 500, include })).map(view);
  }

  const q = String(params.q ?? "").trim().slice(0, 100);
  const filter = { q, status: pick(params.status, STATUSES), email: pick(params.email, ["with", "without"] as const), phone: pick(params.phone, ["with", "without"] as const), social: pick(params.social, ["with", "without"] as const) };
  const filtered = Object.values(filter).some(Boolean);
  const exportHref = (format: string) => `/analysis/export?${new URLSearchParams({ format, ...Object.fromEntries(Object.entries(filter).filter(([, v]) => v)) })}`;
  const select = "field max-w-44";
  const tinyfish = !!getKey("TINYFISH_API_KEY");

  return (
    <>
      <PageBanner title="Website Analysis" intro="Open each website in a browser and find its contact details, social links, technology and what could be improved." />
      <Section>
        <dl className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-5">
          {([["All analyses", total], ["Waiting", count("QUEUED")], ["Running", count("RUNNING")], ["Done", count("DONE")], ["Failed", count("FAILED")]] as const).map(([label, value]) => (
            <div key={label} className="border-l-4 border-accent bg-white px-4 py-3">
              <dt className="font-display text-xs font-bold uppercase tracking-[0.1em]">{label}</dt>
              <dd className="font-display text-3xl font-extrabold text-ink">{value}</dd>
            </div>
          ))}
        </dl>
        <p className={`mb-6 text-sm font-semibold ${workerOn || !waiting ? "text-ink" : "text-amber-700"}`}>
          {generate
            ? `${workerOn ? "Worker: running." : "Worker: not running. Websites wait until it starts: restart npm run dev, or run npm run worker."} ${tinyfish ? "TinyFish: connected." : "TinyFish: no key set (TINYFISH_API_KEY), so only the browser is used."}`
            : waiting ? "These websites are analysed by your computer: they finish when npm run dev is running there." : "Websites are analysed on your own computer. You can view and export results here."}
        </p>
        <nav aria-label="Analysis" className="mb-6 flex gap-1 overflow-x-auto border-b border-slate2/30">
          {TABS.map(([key, label]) => (
            <Link key={key} href={`/analysis?tab=${key}`} aria-current={tab === key ? "page" : undefined}
              className={`whitespace-nowrap border-b-4 px-4 py-2 font-display font-bold uppercase tracking-[0.08em] ${tab === key ? "border-brand text-ink" : "border-transparent hover:text-brand"}`}>
              {label}{key === "results" && total ? ` (${total})` : ""}
            </Link>
          ))}
        </nav>

        {tab === "batch" && (
          <div className="grid gap-8">
            <BatchUpload studio={generate} />
            {rows.length > 0 && (
              <div>
                <h2 className="mb-3 text-2xl font-bold tracking-wide text-ink">Latest batch</h2>
                <AnalysisTable rows={rows} studio={generate} />
              </div>
            )}
          </div>
        )}
        {tab === "single" && (
          <div className="grid gap-8">
            <SingleForm studio={generate} />
            {rows.length > 0 && (
              <div>
                <h2 className="mb-3 text-2xl font-bold tracking-wide text-ink">Recent</h2>
                <AnalysisTable rows={rows} studio={generate} selectable={false} />
              </div>
            )}
          </div>
        )}
        {tab === "results" && (
          <>
            <form action="/analysis" className="mb-4 flex flex-wrap gap-3">
              <input type="hidden" name="tab" value="results" />
              <input name="q" defaultValue={q} placeholder="Search website or business" aria-label="Search" className="field max-w-sm" />
              <select name="status" defaultValue={filter.status} aria-label="Status" className={select}>
                <option value="">Any status</option><option value="QUEUED">Waiting</option><option value="RUNNING">Running</option><option value="DONE">Done</option><option value="FAILED">Failed</option>
              </select>
              {([["email", "email"], ["phone", "phone"], ["social", "social links"]] as const).map(([name, label]) => (
                <select key={name} name={name} defaultValue={filter[name]} aria-label={label} className={select}>
                  <option value="">Any {label}</option><option value="with">Found {label}</option><option value="without">No {label} found</option>
                </select>
              ))}
              <button type="submit" className="btn">Filter</button>
              {filtered && <Link href="/analysis?tab=results" className="self-center text-sm underline">Clear</Link>}
            </form>
            <div className="mb-3 flex flex-wrap items-center gap-x-6 gap-y-2">
              <p className="text-sm font-semibold text-ink">{filtered ? `${rows.length} of ${total} analyses` : `${total} analyses`}</p>
              {rows.length > 0 && (
                <p className="text-sm">Export {filtered ? "these" : "all"}: <a href={exportHref("xlsx")} className="font-semibold text-brand underline">Excel (.xlsx)</a> · <a href={exportHref("csv")} className="font-semibold text-brand underline">CSV</a></p>
              )}
            </div>
            {rows.length === 0 ? <EmptyState title="No analyses found" text={filtered ? "Try a different search or filter." : "Start one under Batch Analysis or Individual Analysis."} /> : <AnalysisTable rows={rows} studio={generate} />}
          </>
        )}
      </Section>
    </>
  );
}
