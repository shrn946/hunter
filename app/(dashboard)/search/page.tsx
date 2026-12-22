import type { Metadata } from "next";
import Link from "next/link";
import { PageBanner, Section } from "@/components/page";
import { AllRecords, type Rec } from "@/components/search/all-records";
import { Finder } from "@/components/search/finder";
import { Results } from "@/components/search/results";
import { ProspectsProvider } from "@/components/search/prospects";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getKey, loadKeys } from "@/lib/keys";
import { countries, statesOf } from "@/lib/places";
import { phonesWithMarks } from "@/lib/phones";
import { availableModels } from "@/lib/claude-api";
import { claudeMode } from "@/lib/claude-mode";
import { keyStatus } from "@/lib/keys";
import { MODELS } from "@/lib/models";
import { SERVICES_KEY, savedServices } from "@/lib/services";
import { loadBrand } from "@/lib/brand";
import { liveBase } from "@/lib/live";
import { STUDIO } from "@/lib/mode";
import { REMINDER_KEY, savedReminder } from "@/lib/reminder";
import { urlKey } from "@/lib/urls";
import { savedSearches } from "@/lib/search-history";

export const metadata: Metadata = { title: "Search" };

export default async function SearchPage() {
  await requireUser();
  await loadKeys(db);
  const history = await savedSearches(db);
  const brand = await loadBrand();
  const { emailModel } = await claudeMode(db);
  const keySource = keyStatus().find((k) => k.name === "ANTHROPIC_API_KEY")?.source ?? "";
  const workerSeen = (await db.setting.findUnique({ where: { key: "worker" } }))?.updatedAt;
  const setup = {
    models: keySource ? await availableModels() : MODELS, emailModel, keySource,
    services: savedServices((await db.setting.findUnique({ where: { key: SERVICES_KEY } }))?.value),
    workerOn: !STUDIO || (!!workerSeen && Date.now() - workerSeen.getTime() < 45_000),
  };
  const marks = new Map((await db.setting.findMany({ where: { key: { startsWith: "wa:" } } })).map((m) => [m.key.slice(3), m.value]));
  const phonesOf = (phone: string, hints: string) => phonesWithMarks(phone, hints, marks);
  // Every business from every saved search, once each (by website, else by name), newest search first.
  const seen = new Set<string>();
  const records: Rec[] = [];
  const inList = new Set((await db.client.findMany({ select: { websiteUrl: true } })).map((c) => urlKey(c.websiteUrl ?? "").split("/")[0]).filter(Boolean));
  // When each business's email goes: its schedule, found through the client's website.
  const sends = new Map<string, { at: string; status: string; zone?: string }>();
  const plans = await db.setting.findMany({ where: { key: { startsWith: "schedule:" } } });
  if (plans.length) {
    const demos = await db.demo.findMany({ where: { id: { in: plans.map((p) => p.key.slice(9)) } }, select: { id: true, client: { select: { websiteUrl: true } } } });
    for (const d of demos) {
      const raw = plans.find((p) => p.key === `schedule:${d.id}`)?.value;
      const site = urlKey(d.client.websiteUrl ?? "").split("/")[0];
      if (!raw || !site) continue;
      try { const s = JSON.parse(raw) as { at: string; status: string; localZone?: string; paused?: boolean }; if (s.status !== "CANCELLED" && !s.paused) sends.set(site, { at: s.at, status: s.status, zone: s.localZone }); } catch { /* ignore a damaged row */ }
    }
  }
  for (const h of history) for (const r of h.results) {
    const key = (r.website || r.name).toLowerCase().replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
    if (seen.has(key)) continue;
    seen.add(key);
    records.push({ phones: phonesOf(r.phone ?? "", `${r.address ?? ""} ${r.country ?? ""} ${r.website ?? ""}`), name: r.name, website: r.website ?? "", email: r.email ?? "", phone: r.phone ?? "", category: r.category ?? "", place: [r.city, r.state, r.country].filter(Boolean).join(", "), platform: r.platform ?? "", socials: r.socials ?? [], inList: !!r.website && inList.has(urlKey(r.website).split("/")[0]), search: `${h.what} in ${h.where}`, send: r.website ? sends.get(urlKey(r.website).split("/")[0]) : undefined });
  }
  const missing = [!getKey("SERPAPI_API_KEY") && "SerpApi", !getKey("TINYFISH_API_KEY") && "TinyFish"].filter(Boolean);
  return (
    <>
      <PageBanner title="Search" intro="Find businesses on Google Maps and the web, then add the good ones to Clients." />
      <ProspectsProvider>
      <Section>
        {missing.length > 0 && <p className="mb-4 text-sm font-semibold text-amber-700">No {missing.join(" or ")} key yet. <Link href="/settings" className="underline">Add it in Settings</Link>.</p>}
        <details open className="mb-5 border-l-4 border-accent bg-white px-5 py-3 text-sm">
          <summary className="cursor-pointer font-semibold text-ink">Using free accounts</summary>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li><strong>SerpApi (Google Maps), free plan:</strong> 250 searches a month, 50 an hour. One search returns up to 20 businesses, so 5 results cost the same as 20. 40 results use two searches, 60 use three.</li>
            <li><strong>TinyFish (web), free plan:</strong> 30 requests a minute, up to 12,000 a day. One search here can use a few requests.</li>
            <li><strong>Save your searches:</strong> open one under Saved searches instead of running it again. That uses nothing.</li>
            <li><strong>Keys:</strong> add them in <Link href="/settings" className="underline">Settings</Link>. Check what is left on serpapi.com/dashboard.</li>
            <li><strong>Next step:</strong> added businesses wait on the Clients page. Analyze them there when you like.</li>
          </ul>
        </details>
        <Finder before={<AllRecords records={records} local={STUDIO} live={liveBase()} brand={brand} reminder={savedReminder((await db.setting.findUnique({ where: { key: REMINDER_KEY } }))?.value)} setup={setup} />} countries={countries()} startStates={statesOf("AU")} history={history.map((s) => ({ id: s.id, label: `${s.what} in ${s.where}`, count: s.results.length, at: s.at.slice(0, 10) }))} />
        <Results />
        <p className="mt-4 text-xs">City names from GeoNames (geonames.org), CC BY 4.0.</p>
      </Section>
      </ProspectsProvider>
    </>
  );
}
