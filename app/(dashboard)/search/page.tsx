import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, PageBanner, Section } from "@/components/page";
import { Finder } from "@/components/search/finder";
import { requireUser } from "@/lib/auth";
import { getKey } from "@/lib/keys";
import { STUDIO } from "@/lib/mode";
import { countries, statesOf } from "@/lib/places";
import { savedSearches } from "@/lib/search-history";

export const metadata: Metadata = { title: "Search" };

export default async function SearchPage() {
  await requireUser();
  const missing = [!getKey("SERPAPI_API_KEY") && "SerpApi", !getKey("TINYFISH_API_KEY") && "TinyFish"].filter(Boolean);
  return (
    <>
      <PageBanner title="Search" intro="Find businesses on Google Maps and the web, then add the good ones to your list." />
      <Section>
        {!STUDIO ? (
          <EmptyState title="Local Machine Required" text="Searching uses the API keys kept on your own computer. Run it there." />
        ) : (
          <>
            {missing.length > 0 && <p className="mb-4 text-sm font-semibold text-amber-700">No {missing.join(" or ")} key yet. <Link href="/settings" className="underline">Add it in Settings</Link>.</p>}
            <details open className="mb-5 border-l-4 border-accent bg-white px-5 py-3 text-sm">
              <summary className="cursor-pointer font-semibold text-ink">Using free accounts</summary>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                <li><strong>SerpApi (Google Maps), free plan:</strong> 250 searches a month, 50 an hour. One search returns up to 20 businesses, so 5 results cost the same as 20. 40 results use two searches, 60 use three.</li>
                <li><strong>TinyFish (web), free plan:</strong> 30 requests a minute, up to 12,000 a day. One search here can use a few requests.</li>
                <li><strong>Save your searches:</strong> open one under Saved searches instead of running it again. That uses nothing.</li>
                <li><strong>Keys:</strong> add them in <Link href="/settings" className="underline">Settings</Link>. Check what is left on serpapi.com/dashboard.</li>
                <li><strong>Next step:</strong> added businesses wait on <Link href="/workflow" className="underline">Clients</Link>. Analyze them there when you like.</li>
              </ul>
            </details>
            <Finder countries={countries()} startStates={statesOf("AU")} history={savedSearches().map((s) => ({ id: s.id, label: `${s.what} in ${s.where}`, count: s.results.length, at: s.at.slice(0, 10) }))} />
            <p className="mt-4 text-xs">City names from GeoNames (geonames.org), CC BY 4.0.</p>
          </>
        )}
      </Section>
    </>
  );
}
