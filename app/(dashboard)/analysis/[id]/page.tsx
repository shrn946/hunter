import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DetailActions } from "@/components/analysis/detail-actions";
import { Refresh } from "@/components/studio/shared";
import { StatusBadge } from "@/components/analysis/table";
import { PageBanner, Section } from "@/components/page";
import { foundSummary, view, type Issue } from "@/lib/analysis-data";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { canGenerate } from "@/lib/online";

export const metadata: Metadata = { title: "Website analysis" };

const card = "border-t-4 border-brand bg-white p-6";
const h2 = "mb-3 text-2xl font-bold tracking-wide text-ink";
const TONE = { high: "border-red-700 text-red-700", medium: "border-amber-600 text-amber-700", low: "border-slate2 text-slate2" } as const;

const Yes = () => <span className="font-bold text-ink" aria-label="Found">Found</span>;
const No = () => <span className="text-amber-700" aria-label="Not found">Not found</span>;

function Issues({ list, empty }: { list: Issue[]; empty: string }) {
  if (!list.length) return <p className="text-sm">{empty}</p>;
  return (
    <ul className="grid gap-2">
      {list.map((i, n) => (
        <li key={n} className="flex items-start gap-3 text-sm">
          <span className={`mt-0.5 w-16 shrink-0 border px-1.5 py-0.5 text-center text-[11px] font-bold uppercase ${TONE[i.priority]}`}>{i.priority}</span>
          <span>{i.text}</span>
        </li>
      ))}
    </ul>
  );
}

function Facts({ items }: { items: [string, React.ReactNode][] }) {
  return (
    <dl className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
      {items.filter(([, v]) => v !== null && v !== undefined && v !== "").map(([label, value]) => (
        <div key={label} className="border-l-4 border-accent bg-mist px-3 py-2">
          <dt className="text-xs font-bold uppercase tracking-wide">{label}</dt>
          <dd className="break-words text-lg font-bold text-ink">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

const sec = (ms: unknown) => (typeof ms === "number" ? `${(ms / 1000).toFixed(1)}s` : null);
const yn = (v: unknown) => (v === true ? "Yes" : v === false ? "No" : null);

export default async function AnalysisDetail({ params }: { params: Promise<{ id: string }> }) {
  await requireUser();
  const { id } = await params;
  const row = await db.siteAnalysis.findUnique({ where: { id }, include: { client: { select: { businessName: true } } } }).catch(() => null);
  if (!row) notFound();
  const v = view(row);
  const found = foundSummary(v);
  const done = v.status === "DONE";
  const foundCount = (found.email ? 1 : 0) + (found.phone ? 1 : 0) + found.platforms.filter((p) => p.url).length;
  const d = v.design, p = v.perf, s = v.seo;
  const designIssues = (d.issues as Issue[] | undefined) ?? [], perfIssues = (p.issues as Issue[] | undefined) ?? [], seoIssues = (s.issues as Issue[] | undefined) ?? [];

  return (
    <>
      <PageBanner title={v.host} intro={v.businessName ? `${v.businessName}${v.location ? `, ${v.location}` : ""}` : "Website analysis"} />
      <Section>
        <Refresh active={v.status === "QUEUED" || v.status === "RUNNING"} />
        <p className="mb-4 text-sm"><Link href="/analysis?tab=results" className="font-semibold text-brand underline">Back to results</Link></p>

        <div className={`${card} mb-8 grid gap-4`}>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <StatusBadge status={v.status} />
            <a href={v.url} target="_blank" rel="noreferrer" className="break-all font-semibold text-brand underline">{v.url}</a>
            {v.clientName && <span className="text-sm">Lead: <Link href={`/leads/${v.clientId}`} className="font-semibold text-brand underline">{v.clientName}</Link>{v.applied ? ` (${v.applied})` : ""}</span>}
            {v.finishedAt && <span className="text-sm">Analysed {v.finishedAt.slice(0, 16).replace("T", " ")} UTC{v.usedTinyfish ? ", read with TinyFish too" : ""}</span>}
          </div>
          {v.status === "RUNNING" && <p className="text-sm font-semibold">{v.step || "Working"}...</p>}
          {v.status === "QUEUED" && <p className="text-sm font-semibold">Waiting for the worker on your computer.</p>}
          {v.status === "FAILED" && <p role="alert" className="text-sm font-semibold text-red-700">{v.error}</p>}
          {v.summary && <p className="max-w-3xl">{v.summary}</p>}
          <DetailActions id={v.id} studio={await canGenerate()} done={done} hasLead={!!v.clientId} />
        </div>

        {done && (
          <div className="grid gap-8">
            <section className={card} aria-labelledby="found">
              <h2 id="found" className={h2}>Contact details found: {foundCount} of {2 + found.platforms.length}</h2>
              <table className="w-full max-w-3xl text-left text-sm [&_td]:py-2 [&_td]:pr-4 [&_td]:align-top [&_th]:py-2 [&_th]:pr-4 [&_tr]:border-b [&_tr]:border-mist">
                <thead><tr className="font-display uppercase tracking-[0.1em]"><th>What</th><th>Result</th><th>Where it was found</th></tr></thead>
                <tbody>
                  <tr>
                    <td className="font-semibold">Email</td>
                    <td>{v.emails.length ? <ul>{v.emails.map((e) => <li key={e.value}><a href={`mailto:${e.value}`} className="underline">{e.value}</a></li>)}</ul> : <No />}</td>
                    <td>{v.emails.length ? <ul>{v.emails.map((e) => <li key={e.value}>{e.page}</li>)}</ul> : "-"}</td>
                  </tr>
                  <tr>
                    <td className="font-semibold">Phone</td>
                    <td>{v.phones.length ? <ul>{v.phones.map((e) => <li key={e.value}><a href={`tel:${e.value.replace(/[^\d+]/g, "")}`} className="underline">{e.value}</a></li>)}</ul> : <No />}</td>
                    <td>{v.phones.length ? <ul>{v.phones.map((e) => <li key={e.value}>{e.page}</li>)}</ul> : "-"}</td>
                  </tr>
                  {found.platforms.map((pl) => {
                    const hits = v.socials.filter((x) => x.platform === pl.name);
                    return (
                      <tr key={pl.name}>
                        <td className="font-semibold">{pl.name}</td>
                        <td>{hits.length ? <ul>{hits.map((h) => <li key={h.url} className="break-all"><a href={h.url} target="_blank" rel="noreferrer" className="underline">{h.url.replace(/^https?:\/\/(www\.)?/, "")}</a></li>)}</ul> : <No />}</td>
                        <td>{hits.length ? <ul>{hits.map((h) => <li key={h.url}>{h.page}</li>)}</ul> : "-"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {v.contactPages.length > 0 && <p className="mt-3 text-sm">Pages also checked: {v.contactPages.map((u) => { try { return new URL(u).pathname; } catch { return u; } }).join(", ")}</p>}
            </section>

            <section className={card} aria-labelledby="opps">
              <h2 id="opps" className={h2}>Improvement opportunities ({v.issues.length})</h2>
              <Issues list={v.issues} empty="Nothing stood out." />
            </section>

            <section className={card} aria-labelledby="tech">
              <h2 id="tech" className={h2}>Technology</h2>
              {v.tech.length ? (
                <div className="flex flex-wrap gap-2">
                  {v.tech.map((t) => <span key={t.name} className="border border-slate2/50 px-2.5 py-1 text-sm"><span className="font-semibold">{t.name}</span> <span className="text-xs">{t.category}</span></span>)}
                </div>
              ) : <p className="text-sm">Nothing could be identified (the browser could not open the site).</p>}
            </section>

            <section className={card} aria-labelledby="design">
              <h2 id="design" className={h2}>Design and usability</h2>
              <Facts items={[["Score", v.score != null ? `${v.score}/10` : null], ["Phone overflow", typeof d.mobileOverflowPx === "number" ? `${Math.max(0, d.mobileOverflowPx as number)}px` : null], ["Small text", typeof d.smallTextPct === "number" ? `${d.smallTextPct}%` : null], ["Tiny tap targets", typeof d.tinyTargetsPct === "number" ? `${d.tinyTargetsPct}%` : null], ["Fonts", Array.isArray(d.fonts) ? (d.fonts as string[]).length : null], ["Footer year", (d.copyrightYear as number | null) ?? null], ["Clear call to action", yn(d.hasCta)]]} />
              <p className="mb-3 text-xs">The score is estimated from the page structure and a phone-size check. It is not a visual review.</p>
              <Issues list={designIssues} empty="No design problems were detected." />
              {v.designNotes.length > 0 && <><h3 className="mb-2 mt-5 font-bold text-ink">Claude&apos;s notes</h3><ul className="list-disc pl-5 text-sm">{v.designNotes.map((n) => <li key={n}>{n}</li>)}</ul></>}
            </section>

            <section className={card} aria-labelledby="perf">
              <h2 id="perf" className={h2}>Speed</h2>
              <Facts items={[["Server answer", sec(p.ttfbMs)], ["Page ready", sec(p.domMs)], ["Fully loaded", sec(p.loadMs)], ["Files requested", (p.requests as number | null) ?? null], ["Download size", typeof p.transferKb === "number" ? `${((p.transferKb as number) / 1024).toFixed(1)} MB` : null], ["Compressed", yn(p.compressed)], ["Broken files", (p.failedFiles as number | null) ?? null]]} />
              <Issues list={perfIssues} empty="No speed problems were detected." />
            </section>

            <section className={card} aria-labelledby="seo">
              <h2 id="seo" className={h2}>Search (SEO)</h2>
              <Facts items={[["Title length", (s.titleLength as number | null) ?? null], ["Description length", (s.descriptionLength as number | null) ?? null], ["Main headings", Array.isArray(s.h1) ? (s.h1 as string[]).length : null], ["https", yn(s.https)], ["Sitemap", yn(s.hasSitemap)], ["robots.txt", yn(s.hasRobotsTxt)], ["Images without alt", typeof s.imagesMissingAlt === "number" ? `${s.imagesMissingAlt} of ${s.imagesTotal}` : null], ["Share preview tags", yn(s.openGraph)]]} />
              {typeof s.title === "string" && s.title && <p className="mb-1 text-sm"><span className="font-semibold">Title:</span> {s.title}</p>}
              {typeof s.description === "string" && s.description && <p className="mb-3 text-sm"><span className="font-semibold">Description:</span> {s.description}</p>}
              <Issues list={seoIssues} empty="No search problems were detected." />
            </section>

            {v.warnings.length > 0 && (
              <section className={card} aria-labelledby="notes">
                <h2 id="notes" className={h2}>Notes</h2>
                <ul className="list-disc pl-5 text-sm">{v.warnings.map((w) => <li key={w}>{w}</li>)}</ul>
              </section>
            )}
          </div>
        )}
      </Section>
    </>
  );
}
