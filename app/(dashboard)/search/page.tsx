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
import { urlKey } from "@/lib/urls";
import { savedSearches } from "@/lib/search-history";

export const metadata: Metadata = { title: "Search" };

export default async function SearchPage() {
  await requireUser();
  await loadKeys(db);
  const history = await savedSearches(db);
  const marks = new Map((await db.setting.findMany({ where: { key: { startsWith: "wa:" } } })).map((m) => [m.key.slice(3), m.value]));
  const phonesOf = (phone: string, hints: string) => phonesWithMarks(phone, hints, marks);
  // Every business from every saved search, once each (by website, else by name), newest search first.
  const seen = new Set<string>();
  const records: Rec[] = [];
  const inList = new Set((await db.client.findMany({ select: { websiteUrl: true } })).map((c) => urlKey(c.websiteUrl ?? "").split("/")[0]).filter(Boolean));
  for (const h of history) for (const r of h.results) {
    const key = (r.website || r.name).toLowerCase().replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
    if (seen.has(key)) continue;
    seen.add(key);
    records.push({ phones: phonesOf(r.phone ?? "", `${r.address ?? ""} ${r.country ?? ""} ${r.website ?? ""}`), name: r.name, website: r.website ?? "", email: r.email ?? "", phone: r.phone ?? "", category: r.category ?? "", place: [r.city, r.state, r.country].filter(Boolean).join(", "), platform: r.platform ?? "", socials: r.socials ?? [], inList: !!r.website && inList.has(urlKey(r.website).split("/")[0]), search: `${h.what} in ${h.where}` });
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
        <Finder before={<AllRecords records={records} />} countries={countries()} startStates={statesOf("AU")} history={history.map((s) => ({ id: s.id, label: `${s.what} in ${s.where}`, count: s.results.length, at: s.at.slice(0, 10) }))} />
        <Results />
        <p className="mt-4 text-xs">City names from GeoNames (geonames.org), CC BY 4.0.</p>
      </Section>
      </ProspectsProvider>
    </>
  );
}
